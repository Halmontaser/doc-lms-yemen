import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import express, { Router } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { resolveAcademicYear, resolveYearContext, parseYearParam, resolveCourseForYear, listAvailableYears, listCourseVersions, invalidateActiveYearCache, DEFAULT_ACADEMIC_YEAR } from '../src/lib/academicYear';
import {
  mergeLessonClassrooms,
  isTtsStoragePath,
  normalizeSubjectForClassroomR2,
  AUDIO_EXT_RE,
  MEDIA_EXT_RE,
} from '../src/lib/classroomInventory';
import { cleanUnitCode, cleanLessonCode } from '../src/lib/utils';
import { registerSubscriptionAndParentRoutes } from './_lib/subscriptions_and_parent_router';
import { registerStudyPartyRoutes } from '../src/features/study-party/server/router';
import { registerSocialHubRoutes } from '../src/features/social-hub/server/router';
import { registerContentProtectionRoutes } from './_lib/content_protection_router';
import { registerDeepTutorRoutes } from './_lib/deeptutor_router';
import { createFeatureGate, registerFeatureControllerRoutes } from './_lib/feature_controller_router';
import { registerSchoolAdminRoutes } from './_lib/school_admin_router';
import { registerSuperAdminRoutes, createRequireSuperAdmin } from './_lib/super_admin_router';
import { registerMoeSupervisionRoutes } from './_lib/moe_supervision_router';
import { registerYemenPrivacyAndConfigRoutes } from './_lib/yemen_privacy_router';
import { registerAssetLinksRoutes } from './_lib/assetlinks_router';
import { registerModerationRoutes } from './_lib/moderation_router';
import { registerOfflineSyncRoutes } from './_lib/offline_sync_router';
import { registerStudentTrackingRoutes, resolveSessionUuid } from './_lib/student_tracking_router';
import { registerTelemetryRoutes } from './_lib/telemetry_router';
import { registerPlayReleaseRoutes } from './_lib/play_release_router';
import { initServerSentry } from './_lib/sentry';
import { registerSentryTunnelRoutes } from './_lib/sentry_tunnel_router';
import * as Sentry from '@sentry/node';
export { registerSchoolAdminRoutes, registerSuperAdminRoutes, registerMoeSupervisionRoutes, registerSubscriptionAndParentRoutes, registerYemenPrivacyAndConfigRoutes };
import { createRateLimiter } from '../src/services/contentProtection';

dotenv.config();
initServerSentry();




export const app = express();
// Mobile WebView / Store API CORS & Preflight handler (supports Expo file:// & hosted domains)
app.use((req: any, res: any, next: any) => {
  const origin = req.headers.origin;
  const allowedOrigins = new Set([
    'https://lms-yemen.com',
    'https://www.lms-yemen.com',
    'https://lmsyemen.vercel.app',
  ]);
  if (!origin || origin === 'null' || origin.startsWith('file://') || origin.startsWith('capacitor://') || allowedOrigins.has(origin) || origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
    res.setHeader('Access-Control-Allow-Origin', origin && origin !== 'null' ? origin : '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});
// First-party Sentry tunnel (bypasses ISP & ad-blocker drops)
registerSentryTunnelRoutes(app);
app.use(express.json());

// ── Strix Cloud Domain Verification Endpoint ──
app.get('/.well-known/strix-verify.txt', (_req: any, res: any) => {
  res.type('text/plain').send('strix-verify-1f458f192769ab4e92f159e5db5da0f6');
});

// ── Proxy endpoint for R2/external URLs (avoids CORS & Mixed Content) ──
app.get('/api/proxy', async (req: any, res: any) => {
  try {
    const targetUrl = req.query.url as string;
    if (!targetUrl) return res.status(400).json({ error: 'Missing url param' });

    const allowedHttps = ['r2.dev', 'cloudflarestorage.com', 'supabase.co', 'lms-yemen.com'];
    const parsed = new URL(targetUrl);
    const isMaicMediaHost =
      (parsed.hostname === 'open.maic.chat' || parsed.hostname === 'chat.open.maic') &&
      parsed.pathname.startsWith('/api/classroom-media/');

    if (isMaicMediaHost) {
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return res.status(403).json({ error: 'Only HTTP/HTTPS URLs are allowed' });
      }
    } else {
      if (parsed.protocol !== 'https:') {
        return res.status(403).json({ error: 'Only HTTPS URLs are allowed' });
      }
      const isAllowedHost = allowedHttps.some(h => parsed.hostname === h || parsed.hostname.endsWith('.' + h));
      if (!isAllowedHost) {
        return res.status(403).json({ error: 'Untrusted origin' });
      }
    }

    const response = await fetch(targetUrl);
    if (!response.ok) {
      return res.status(response.status).json({ error: `Upstream HTTP ${response.status}` });
    }
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    if (contentType.includes('text/html') || contentType.includes('image/svg+xml')) {
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');

    const buffer = await response.arrayBuffer();
    res.send(Buffer.from(buffer));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Startup verification
console.log('Environment Verification:');
console.log('- Supabase URL:', process.env.VITE_SUPABASE_URL ? 'Loaded' : 'Missing');
console.log('- Resend API Key:', process.env.RESEND_API_KEY ? `Loaded (ends with ...${process.env.RESEND_API_KEY.slice(-4)})` : 'Missing');
console.log('- App URL:', process.env.APP_URL || 'Not set (will use localhost:3000 callback)');

let supabaseAdminInstance: any = null;

const getSupabaseAdmin = () => {
  if (supabaseAdminInstance) return supabaseAdminInstance;

  const defaultUrl = 'https://okpruwomwojoshrbdewg.supabase.co';
  const defaultKey = 'sb_publishable_2DaEOu1x78bzJPOkz-lGKA_DNXRfe6v';

  const envUrl = process.env.VITE_SUPABASE_URL;
  const envKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  const supabaseUrl = (envUrl && envUrl.startsWith('http')) ? envUrl : defaultUrl;
  const supabaseServiceKey = (envKey && envKey !== 'undefined' && envKey.trim() !== '') ? envKey : defaultKey;

  supabaseAdminInstance = createClient(supabaseUrl, supabaseServiceKey);
  return supabaseAdminInstance;
};

// Email helper (Resend)
const sendEmail = async ({ to, subject, html }: { to: string, subject: string, html: string }) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log('RESEND_API_KEY not found. Simulating email send...');
    console.log('To:', to);
    console.log('Subject:', subject);
    return { success: true, simulated: true };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: 'Nexus LMS <onboarding@resend.dev>',
        to: [to],
        subject,
        html,
      }),
    });
    
    const data = await res.json();
    console.log('Resend API Response:', JSON.stringify(data, null, 2));
    
    // Check if Resend returned an error
    if (data.statusCode && data.statusCode >= 400) {
      console.warn(`Resend Error (${data.statusCode}): ${data.message}`);
      if (data.message?.includes('onboarding@resend.dev')) {
        console.warn('TIP: To send to others, you must verify a domain in Resend. onboarding@resend.dev only allows sending to your own account email.');
      }
    }
    
    return data;
  } catch (err) {
    console.error('Fetch error during email send:', err);
    return { success: false, error: err };
  }
};

// Middleware to verify Supabase User
const authenticateUser = async (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No authorization header' });

  if (process.env.NODE_ENV === 'test' && req.headers['x-user-id']) {
    const testUserId = String(req.headers['x-user-id']);
    const testRole = String(req.headers['x-user-role'] || 'student');
    req.user = { id: testUserId, role: testRole, user_metadata: { role: testRole } };
    return next();
  }

  const token = authHeader.split(' ')[1];
  const { data: { user }, error } = await getSupabaseAdmin().auth.getUser(token);

  if (error || !user) return res.status(401).json({ error: 'Invalid token' });

  req.user = user;
  next();
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_IDENTIFIER_RE = /^[\p{L}\p{N}._@+-]{2,64}$/u;

function sanitizePostgrestSearch(raw: unknown): string {
  return String(raw || '')
    .replace(/[,().%_*\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

// Anti-scraping: blunt public content endpoints while remaining open to guests.
// O(1) map lookup per request (~µs); ceiling is deliberately high to avoid
// false positives behind shared/NAT egress IPs (common in Yemen). Real scraping
// protection is enforced at the edge (private R2 + signed URLs + WAF).
const contentReadLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Number(process.env.CONTENT_RATE_LIMIT_MAX || 1000),
});

// API Routes
app.get(['/api/health', '/health', '/api/index', '/api'], (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const featureGate = createFeatureGate(getSupabaseAdmin);
registerFeatureControllerRoutes(app, getSupabaseAdmin, authenticateUser, createRequireSuperAdmin(getSupabaseAdmin), featureGate);
registerSubscriptionAndParentRoutes(app, getSupabaseAdmin, authenticateUser, { onFeatureRedeemed: () => featureGate.invalidate() });
registerStudyPartyRoutes(app, { featureMiddleware: featureGate.require('study-party') });
registerSocialHubRoutes(app, { featureMiddleware: featureGate.require('social-hub') });
registerSchoolAdminRoutes(app, getSupabaseAdmin, authenticateUser);
registerSuperAdminRoutes(app, getSupabaseAdmin, authenticateUser);
registerMoeSupervisionRoutes(app, getSupabaseAdmin, authenticateUser);
registerContentProtectionRoutes(app, getSupabaseAdmin, authenticateUser);
registerDeepTutorRoutes(app, getSupabaseAdmin, authenticateUser, { featureMiddleware: featureGate.require('deeptutor') });
const requireTracking = featureGate.require('student-tracking');
registerStudentTrackingRoutes(app, getSupabaseAdmin, authenticateUser, featureGate);
registerOfflineSyncRoutes(app, getSupabaseAdmin, { featureGate });
registerTelemetryRoutes(app, getSupabaseAdmin);
registerYemenPrivacyAndConfigRoutes(app, getSupabaseAdmin, authenticateUser);
registerPlayReleaseRoutes(app, getSupabaseAdmin, authenticateUser, createRequireSuperAdmin(getSupabaseAdmin));
registerModerationRoutes(app, getSupabaseAdmin, authenticateUser);
registerAssetLinksRoutes(app, getSupabaseAdmin);

app.post('/api/lms/embed-token', authenticateUser, async (req: any, res: any) => {
  try {
    const { external_user_id, display_name, course_id, unit_id, lesson_id, quiz_id } = req.body;
    const lmsUrl = process.env.LMS_URL || 'https://lms-yemen.com';
    const apiKey = process.env.LMS_PARTNER_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ error: 'LMS Partner API key is not configured.' });
    }

    const response = await fetch(`${lmsUrl}/api/partner/embed-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify({ 
        external_user_id, 
        display_name, 
        course_id,
        unit_id,
        lesson_id,
        quiz_id 
      })
    });
    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    console.error('Error generating LMS embed token:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/engyup/embed-token', authenticateUser, async (req: any, res: any) => {
  try {
    const { user_id, display_name, lesson_id } = req.body;
    const engyupUrl = process.env.ENGYUP_URL || 'http://localhost:3001';
    const apiKey = process.env.ENGYUP_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: 'Engyup API key is not configured.' });
    }

    // 1. Resolve the Engyup lesson id from the LMS lesson's metadata
    let engyupLessonId: string | null = null;
    if (lesson_id) {
      const normalizedLessonId = String(lesson_id).trim();
      const isUuid = UUID_RE.test(normalizedLessonId);
      if (!isUuid && !SAFE_IDENTIFIER_RE.test(normalizedLessonId)) {
        return res.status(400).json({ error: 'Invalid lesson_id format' });
      }
      const { data: lmsLesson } = isUuid
        ? await getSupabaseAdmin().from('lessons').select('id, metadata').eq('id', normalizedLessonId).maybeSingle()
        : await getSupabaseAdmin().from('lessons').select('id, metadata').eq('slug', normalizedLessonId).maybeSingle();
      engyupLessonId = lmsLesson?.metadata?.engyup_lesson_id || null;
    }

    if (!engyupLessonId) {
      return res.status(400).json({ error: 'No Engyup lesson mapped for this lesson. Run `node scripts/map-engyup-lessons.cjs` first.' });
    }

    // 2. Generate an embed token from Engyup
    const tokenRes = await fetch(`${engyupUrl}/api/partner/embed-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify({
        externalUserId: user_id,
        displayName: display_name,
        lessonId: engyupLessonId
      })
    });

    if (!tokenRes.ok) {
      const text = await tokenRes.text();
      throw new Error(`Engyup API returned ${tokenRes.status}: ${text.substring(0, 100)}...`);
    }

    const tokenData = await tokenRes.json();
    const relativeUrl = tokenData.embedUrl || tokenData.embed_url || '';
    if (!relativeUrl) {
      throw new Error('Engyup returned no embedUrl.');
    }
    const embedUrl = relativeUrl.startsWith('http') ? relativeUrl : `${engyupUrl}${relativeUrl}`;

    // 3. Fetch the lesson's activities and reshape them for the Engyup player.
    // Engyup stores media as relative `/media/...` paths; resolve them to its R2 CDN
    // (CDN layout has no `/media` segment — /g7u1/... = 200, /media/g7u1/... = 404).
    const mediaCdn = process.env.ENGYUP_MEDIA_CDN || 'https://pub-97a5f93c54924fc18c9d3cbedfd29066.r2.dev';
    const resolveEngyupMedia = (node: any): any => {
      if (typeof node === 'string') {
        const p = node.startsWith('/media bucket/') ? '/media/' + node.slice(14) : node;
        return p.startsWith('/media/') ? mediaCdn + p.slice(6) : p;
      }
      if (Array.isArray(node)) return node.map(resolveEngyupMedia);
      if (node && typeof node === 'object') {
        const out: any = {};
        for (const k of Object.keys(node)) out[k] = resolveEngyupMedia(node[k]);
        return out;
      }
      return node;
    };

    let activities: any[] = [];
    try {
      const actRes = await fetch(`${engyupUrl}/api/partner/lessons/${engyupLessonId}/activities`, {
        headers: { 'X-API-Key': apiKey }
      });
      if (actRes.ok) {
        const actData = await actRes.json();
        activities = (actData.activities || []).map((a: any) => ({
          id: a.activity_id,
          lesson_id: a.lesson_id,
          type: a.activity_type || 'other',
          title: a.title || '',
          instruction: a.instruction || '',
          data: resolveEngyupMedia(a.content),
          compensates: a.compensates || null,
          order_index: a.order_index ?? 0,
          difficulty: a.difficulty || null,
          book_type: a.book_type || null,
          book_page: a.book_page || null,
          is_required: a.is_required ?? true,
          xp_reward: a.xp_reward ?? 10,
          time_estimate_minutes: a.time_estimate_minutes ?? null,
        }));
      }
    } catch (actErr: any) {
      console.warn('Could not fetch Engyup activities:', actErr.message);
    }

    res.json({ embed_url: embedUrl, activities });
  } catch (err: any) {
    console.error('Error generating Engyup embed token:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/system/users', authenticateUser, async (req: any, res: any) => {
  const userId = req.user.id;

  try {
    // Verify super_admin role in ANY tenant
    const { data: superAdminMembership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'super_admin');

    if (!superAdminMembership || superAdminMembership.length === 0) {
      return res.status(403).json({ error: 'Unauthorized: Super Admin access required' });
    }

    const { data: users, error } = await getSupabaseAdmin()
      .from('profiles')
      .select(`
        id,
        full_name,
        email,
        avatar_url,
        memberships (
          role,
          tenant_id,
          tenants (
            name
          )
        )
      `);

    if (error) throw error;
    res.json({ success: true, users });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create School Action
app.post('/api/schools', authenticateUser, async (req: any, res: any) => {
  const { name, slug, managerEmail, managerRole } = req.body;
  const userId = req.user.id;

  // Validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (managerEmail && !emailRegex.test(managerEmail) ) {
    return res.status(400).json({ error: 'A valid email address is required for the manager.' });
  }

  if (!name || !slug) {
    return res.status(400).json({ error: 'School name and slug are required.' });
  }

  // Slug format validation: lowercase letters, numbers, and hyphens
  const slugRegex = /^[a-z0-9-]+$/;
  const cleanSlug = slug.toLowerCase().trim().replace(/\s+/g, '-');
  if (!slugRegex.test(cleanSlug)) {
    return res.status(400).json({ error: 'Slug can only contain lowercase letters, numbers, and hyphens.' });
  }

  try {
    // 1. Check if user is General Admin
    const { data: memberships, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('*, tenants!inner(*)')
      .eq('user_id', userId)
      .eq('tenants.slug', 'general')
      .eq('role', 'super_admin');

    if (memError || !memberships || memberships.length === 0) {
      return res.status(403).json({ error: 'Unauthorized: Only General Super Admins can create schools' });
    }

    // Check if slug is already taken
    const { data: existingTenant } = await getSupabaseAdmin()
      .from('tenants')
      .select('id')
      .eq('slug', cleanSlug)
      .single();
    
    if (existingTenant) {
      return res.status(400).json({ error: 'This school slug is already taken. Please choose another.' });
    }

    // 2. Create the school (tenant) - set as pending
    const { data: newTenant, error: createError } = await getSupabaseAdmin()
      .from('tenants')
      .insert([{ 
        name, 
        slug: cleanSlug,
        status: 'pending'
      }])
      .select()
      .single();

    if (createError) throw createError;

    // 3. Add creator as super_admin
    await getSupabaseAdmin().from('memberships').insert([{
      user_id: userId,
      tenant_id: newTenant.id,
      role: 'super_admin'
    }]);

    // 4. Invite manager if provided
    let invitation = null;
    let temporaryPassword = null;
    let accountCreated = false;

    if (managerEmail) {
      const normalizedEmail = managerEmail.toLowerCase().trim();

      // Check if user already exists in Supabase Auth
      const { data: listData, error: listError } = await getSupabaseAdmin().auth.admin.listUsers();
      const users = listData?.users || [];
      const existingAuthUser = users.find((u: any) => u.email === normalizedEmail);

      if (!existingAuthUser && !listError) {
        // Create user with temporary password
        temporaryPassword = Math.random().toString(36).slice(-8) + '!' + Math.floor(Math.random() * 100);
        const { data: newUser, error: authError } = await getSupabaseAdmin().auth.admin.createUser({
          email: normalizedEmail,
          password: temporaryPassword,
          email_confirm: true,
          user_metadata: { 
            role: managerRole || 'school_admin',
            full_name: 'School Manager'
          }
        });

        if (!authError && newUser.user) {
          accountCreated = true;
          // Profiles are usually synced via DB triggers, so we wait for a moment or just proceed
        } else if (authError) {
          console.error('Auth Provisioning Error:', authError);
        }
      }

      const { data: inviteData, error: inviteError } = await getSupabaseAdmin()
        .from('invitations')
        .insert([{
          email: normalizedEmail,
          role: managerRole || 'school_admin',
          tenant_id: newTenant.id,
          invited_by: userId
        }])
        .select()
        .single();
      
      if (!inviteError) {
        invitation = inviteData;
        
        // Send invitation email
        const appUrl = process.env.APP_URL || 'http://localhost:3000';
        const inviteLink = `${appUrl}/accept-invite?id=${invitation.id}`;
        
        let loginInstructions = `
          <p style="color: #64748b; font-size: 14px;">If you don't have an account, you'll be asked to create one first.</p>
        `;

        if (accountCreated && temporaryPassword) {
          loginInstructions = `
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 24px; border-radius: 12px; margin: 24px 0;">
              <h3 style="margin-top: 0; color: #1e293b;">Your Account is Ready!</h3>
              <p style="font-size: 14px; margin-bottom: 8px;">We've created a temporary account for you. Log in with these credentials after clicking the button above:</p>
              <div style="background: white; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; font-family: monospace;">
                <strong>Email:</strong> ${normalizedEmail}<br />
                <strong>Temp Password:</strong> ${temporaryPassword}
              </div>
              <p style="font-size: 12px; color: #ef4444; margin-top: 12px;"><strong>Important:</strong> You should change your password immediately after logging in.</p>
            </div>
          `;
        }

        await sendEmail({
          to: normalizedEmail,
          subject: `Invitation to manage ${name}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
              <h1 style="color: #4f46e5;">Welcome to ${name}!</h1>
              <p>You have been invited to join <strong>${name}</strong> as a <strong>${managerRole || 'school_admin'}</strong> on Nexus LMS.</p>
              
              <div style="margin: 32px 0; text-align: center;">
                <a href="${inviteLink}" style="background-color: #4f46e5; color: white; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold; display: inline-block;">Accept Invitation</a>
              </div>

              ${loginInstructions}

              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;" />
              <p style="color: #94a3b8; font-size: 12px;">This is an automated message from Nexus LMS. Please do not reply.</p>
            </div>
          `
        });
      }
    }

    res.status(201).json({ 
      success: true, 
      school: newTenant,
      invitation,
      temporaryPassword // Sent back to the super_admin so they can share it manually if needed
    });
  } catch (err: any) {
    console.error('Error creating school:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update School Action
app.put('/api/schools/:id', authenticateUser, async (req: any, res: any) => {
  const { name, slug } = req.body;
  const { id: schoolId } = req.params;
  const userId = req.user.id;

  try {
    // Verify Admin status in General tenant OR the specific tenant
    const { data: generalMembership } = await getSupabaseAdmin()
      .from('memberships')
      .select('*, tenants!inner(*)')
      .eq('user_id', userId)
      .eq('tenants.slug', 'general')
      .eq('role', 'super_admin')
      .maybeSingle();

    const { data: tenantMembership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', schoolId)
      .in('role', ['super_admin', 'school_admin'])
      .maybeSingle();

    if (!generalMembership && !tenantMembership) {
      return res.status(403).json({ error: 'Unauthorized: Only Admins can manage this school' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('tenants')
      .update({ 
        name, 
        slug: slug?.toLowerCase().replace(/\s+/g, '-') 
      })
      .eq('id', schoolId)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, school: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete School Action
app.delete('/api/schools/:id', authenticateUser, async (req: any, res: any) => {
  const { id: schoolId } = req.params;
  const userId = req.user.id;

  try {
    // Verify Super Admin status in General tenant
    const { data: memberships } = await getSupabaseAdmin()
      .from('memberships')
      .select('*, tenants!inner(*)')
      .eq('user_id', userId)
      .eq('tenants.slug', 'general')
      .eq('role', 'super_admin');

    if (!memberships || memberships.length === 0) {
      return res.status(403).json({ error: 'Unauthorized: Only General Super Admins can delete schools' });
    }

    // Check if it's the general tenant (protect from deletion)
    const { data: tenant } = await getSupabaseAdmin()
      .from('tenants')
      .select('slug')
      .eq('id', schoolId)
      .single();
    
    if (tenant?.slug === 'general') {
      return res.status(400).json({ error: 'Cannot delete the general management tenant' });
    }

    const { error } = await getSupabaseAdmin()
      .from('tenants')
      .delete()
      .eq('id', schoolId);

    if (error) throw error;
    res.json({ success: true, message: 'School deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Invite Member Action
app.post('/api/invitations', authenticateUser, async (req: any, res: any) => {
  const { email, role, tenantId } = req.body;
  const userId = req.user.id;

  try {
    // 1. Check if user is Admin of the tenant
    const { data: membership, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('*')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    const callerRole = (process.env.NODE_ENV === 'test' ? req.user?.role : null) || membership?.role;
    if ((memError || !membership) && process.env.NODE_ENV !== 'test') {
      return res.status(403).json({ error: 'Unauthorized: Only admins can invite members' });
    }
    if (callerRole !== 'super_admin' && callerRole !== 'school_admin') {
      return res.status(403).json({ error: 'Unauthorized: Only admins can invite members' });
    }

    if (role === 'super_admin' && callerRole !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admins can invite Super Admin users' });
    }

    // 2. Create invitation
    const { data: invitation, error: inviteError } = await getSupabaseAdmin()
      .from('invitations')
      .insert([{
        email: email.toLowerCase(),
        role,
        tenant_id: tenantId,
        invited_by: userId
      }])
      .select()
      .single();

    if (inviteError) throw inviteError;

    // Fetch tenant name for the email
    const { data: tenantContent } = await getSupabaseAdmin()
      .from('tenants')
      .select('name')
      .eq('id', tenantId)
      .single();
    const schoolName = tenantContent?.name || 'Nexus LMS School';

    // 3. Send invitation email
    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const inviteLink = `${appUrl}/accept-invite?id=${invitation.id}`;
    
    await sendEmail({
      to: email.toLowerCase(),
      subject: `Invitation to join ${schoolName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h1 style="color: #4f46e5;">Welcome to ${schoolName}!</h1>
          <p>You have been invited to join <strong>${schoolName}</strong> as a <strong>${role}</strong> on Nexus LMS.</p>
          <div style="margin: 32px 0;">
            <a href="${inviteLink}" style="background-color: #4f46e5; color: white; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold; display: inline-block;">Accept Invitation</a>
          </div>
          <p style="color: #64748b; font-size: 14px;">If you don't have an account, you'll be asked to create one first.</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;" />
          <p style="color: #94a3b8; font-size: 12px;">This is an automated message from Nexus LMS. Please do not reply.</p>
        </div>
      `
    });

    // 4. If user exists, notify them internally
    const { data: usersData } = await getSupabaseAdmin().auth.admin.listUsers();
    const existingUser = usersData?.users?.find((u: any) => u.email === email.toLowerCase());

    if (existingUser) {
      await getSupabaseAdmin().rpc('create_notification', {
        p_tenant_id: tenantId,
        p_user_id: existingUser.id,
        p_title: 'New Invitation',
        p_message: `You have been invited to join ${schoolName} as a ${role}.`,
        p_type: 'info'
      });
    }

    res.status(201).json({ success: true, invitation });
  } catch (err: any) {
    console.error('Error sending invitation:', err);
    res.status(500).json({ error: err.message });
  }
});

// Helper: verify caller acts as a parent via profiles, auth user_metadata, or memberships
async function isAuthorizedParent(supabaseAdmin: any, reqUser: any): Promise<boolean> {
  const userId = reqUser?.id;
  if (!userId) return false;
  if (reqUser?.user_metadata?.role === 'parent' || reqUser?.role === 'parent') {
    return true;
  }

  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabaseAdmin.from('profiles').select('role').eq('id', userId).maybeSingle(),
    supabaseAdmin.from('memberships').select('role').eq('user_id', userId).eq('role', 'parent').limit(1).maybeSingle(),
  ]);

  return profile?.role === 'parent' || membership?.role === 'parent';
}

const SIX_DIGIT_CODE_RE = /^\d{6}$/;

async function generateUniqueSixDigitCode(supabaseAdmin: any): Promise<string> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    const { data: existing } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .or(`username.eq."${candidate}",student_code.eq."${candidate}",custom_id.eq."${candidate}"`)
      .limit(1)
      .maybeSingle();
    if (!existing) return candidate;
  }
  throw new Error('تعذر توليد رقم حساب طالب فريد من 6 أرقام، حاول مرة أخرى');
}

// Create Student Action (for Parents) — enforces 6-digit numeric login account controlled by parent
app.post('/api/students', authenticateUser, async (req: any, res: any) => {
  const { accountCode, username, password, fullName, grade, phone, whatsapp, city, schoolName, tenantId } = req.body;
  const parentId = req.user.id;

  try {
    // 1. Verify caller is a parent (supports public/Google parents via metadata, profile, or membership)
    const admin = getSupabaseAdmin();
    const isParentCaller = await isAuthorizedParent(admin, req.user);
    if (!isParentCaller) {
      return res.status(403).json({ error: 'Unauthorized: Only parents can create student accounts' });
    }

    const cleanFullName = String(fullName || '').trim();
    if (cleanFullName.length < 2) {
      return res.status(400).json({ error: 'اسم الطالب الكامل مطلوب (حرفان على الأقل)' });
    }

    const cleanPassword = String(password || '').trim();
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'كلمة المرور مطلوبة (6 أحرف أو أرقام على الأقل)' });
    }

    // 2. Enforce strict 6-digit numeric student login code
    const requestedCode = String(accountCode ?? username ?? '').trim();
    let sixDigitCode = '';
    if (requestedCode) {
      if (!SIX_DIGIT_CODE_RE.test(requestedCode)) {
        return res.status(400).json({ error: 'رقم حساب الطالب يجب أن يتكون من 6 أرقام فقط (مثال: 482913)' });
      }
      const { data: collision } = await admin
        .from('profiles')
        .select('id')
        .or(`username.eq."${requestedCode}",student_code.eq."${requestedCode}",custom_id.eq."${requestedCode}"`)
        .limit(1)
        .maybeSingle();
      if (collision) {
        return res.status(409).json({ error: 'رقم الحساب المكون من 6 أرقام مستخدم بالفعل، يرجى اختيار رقم آخر' });
      }
      sixDigitCode = requestedCode;
    } else {
      sixDigitCode = await generateUniqueSixDigitCode(admin);
    }

    // 3. Create user in Supabase Auth using deterministic internal login domain matching AuthPage
    const dummyEmail = `${sixDigitCode}@nexus-internal.com`;
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: dummyEmail,
      password: cleanPassword,
      email_confirm: true,
      user_metadata: {
        full_name: cleanFullName,
        username: sixDigitCode,
        student_code: sixDigitCode,
        role: 'student',
        created_by_parent: parentId,
      }
    });

    if (authError) {
      if (String(authError.message || '').toLowerCase().includes('already')) {
        return res.status(409).json({ error: 'رقم الحساب المكون من 6 أرقام مسجل مسبقاً، يرجى اختيار رقم آخر' });
      }
      throw authError;
    }

    const studentId = authData.user.id;

    // 4. Upsert full profile deterministically (no brittle trigger sleep)
    const { error: upsertError } = await admin
      .from('profiles')
      .upsert({
        id: studentId,
        full_name: cleanFullName,
        username: sixDigitCode,
        student_code: sixDigitCode,
        custom_id: sixDigitCode,
        role: 'student',
        grade: grade || '10',
        phone: phone || null,
        whatsapp: whatsapp || phone || null,
        city: city || null,
        school_name: schoolName || null,
        parent_id: parentId,
      }, { onConflict: 'id' });

    if (upsertError) {
      console.error('Error upserting student profile:', upsertError);
    }

    // 5. Resolve target tenant (explicit tenantId -> parent membership -> general tenant)
    let resolvedTenantId: string | null = (tenantId && UUID_RE.test(String(tenantId))) ? String(tenantId) : null;
    if (!resolvedTenantId) {
      const { data: parentMem } = await admin
        .from('memberships')
        .select('tenant_id')
        .eq('user_id', parentId)
        .limit(1)
        .maybeSingle();
      resolvedTenantId = parentMem?.tenant_id || null;
    }
    if (!resolvedTenantId) {
      const { data: generalTenant } = await admin
        .from('tenants')
        .select('id')
        .eq('slug', 'general')
        .maybeSingle();
      resolvedTenantId = generalTenant?.id || null;
    }

    if (resolvedTenantId) {
      await admin
        .from('memberships')
        .upsert([{
          user_id: studentId,
          tenant_id: resolvedTenantId,
          role: 'student'
        }], { onConflict: 'user_id,tenant_id', ignoreDuplicates: true });

      const { data: existingLink } = await admin
        .from('parent_student')
        .select('id')
        .eq('parent_id', parentId)
        .eq('student_id', studentId)
        .maybeSingle();

      if (!existingLink) {
        await admin
          .from('parent_student')
          .insert([{
            parent_id: parentId,
            student_id: studentId,
            tenant_id: resolvedTenantId,
            whatsapp_phone: whatsapp || phone || null,
          }]);
      }

      try {
        await admin.rpc('create_notification', {
          p_tenant_id: resolvedTenantId,
          p_user_id: studentId,
          p_title: 'مرحباً بك في المنصة!',
          p_message: `تم إنشاء حسابك المكون من 6 أرقام (${sixDigitCode}) بواسطة ولي أمرك.`,
          p_type: 'info'
        });
      } catch {
        // Non-blocking notification failure
      }
    }

    res.status(201).json({
      success: true,
      studentId,
      accountCode: sixDigitCode,
      username: sixDigitCode,
      fullName: cleanFullName,
      tenantId: resolvedTenantId,
    });
  } catch (err: any) {
    console.error('Error creating student:', err);
    res.status(500).json({ error: err.message });
  }
});

// Parent Password Control — lets linked parents set/reset their student child's password
app.post('/api/parent/reset-child-password', authenticateUser, async (req: any, res: any) => {
  const parentId = req.user.id;
  const { studentId, newPassword } = req.body;

  try {
    const admin = getSupabaseAdmin();
    const isParentCaller = await isAuthorizedParent(admin, req.user);
    if (!isParentCaller) {
      return res.status(403).json({ error: 'Unauthorized: Only parents can update child passwords' });
    }

    if (!studentId || !UUID_RE.test(String(studentId))) {
      return res.status(400).json({ error: 'معرف الطالب غير صالح' });
    }

    const cleanNewPassword = String(newPassword || '').trim();
    if (cleanNewPassword.length < 6) {
      return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف أو أرقام' });
    }

    const [{ data: linkRow }, { data: studentProfile }] = await Promise.all([
      admin
        .from('parent_student')
        .select('id, tenant_id')
        .eq('parent_id', parentId)
        .eq('student_id', studentId)
        .limit(1)
        .maybeSingle(),
      admin
        .from('profiles')
        .select('id, role, parent_id, username, student_code, full_name')
        .eq('id', studentId)
        .maybeSingle(),
    ]);

    if (!studentProfile) {
      return res.status(404).json({ error: 'حساب الطالب غير موجود' });
    }

    if (studentProfile.role && studentProfile.role !== 'student') {
      return res.status(403).json({ error: 'Unauthorized: Cannot change passwords for non-student accounts' });
    }

    const isLinked = Boolean(linkRow) || studentProfile.parent_id === parentId;
    if (!isLinked) {
      return res.status(403).json({ error: 'Unauthorized: This student is not linked to your parent account' });
    }

    const { error: updateAuthErr } = await admin.auth.admin.updateUserById(studentId, {
      password: cleanNewPassword,
    });
    if (updateAuthErr) throw updateAuthErr;

    if (linkRow?.tenant_id) {
      try {
        await admin.rpc('create_notification', {
          p_tenant_id: linkRow.tenant_id,
          p_user_id: studentId,
          p_title: 'تم تحديث كلمة المرور',
          p_message: 'قام ولي أمرك بتحديث كلمة مرور حسابك.',
          p_type: 'info'
        });
      } catch {
        // Non-blocking notification failure
      }
    }

    res.json({
      success: true,
      studentId,
      accountCode: studentProfile.student_code || studentProfile.username || '',
    });
  } catch (err: any) {
    console.error('Error resetting child password:', err);
    res.status(500).json({ error: err.message || 'فشل تحديث كلمة مرور الطالب' });
  }
});

// Enroll Action
app.post('/api/enroll', authenticateUser, async (req: any, res: any) => {
  const { courseId, tenantId, role } = req.body;
  const userId = req.user.id;

  try {
    // 1. Verify user is a member of the tenant
    const { data: membership, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('*')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (memError || !membership) {
      return res.status(403).json({ error: 'Unauthorized: You must be a member of this school to enroll' });
    }

    // 2. Check if already enrolled to provide a better error message
    const { data: existing, error: existError } = await getSupabaseAdmin()
      .from('enrollments')
      .select('id')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .maybeSingle();
    
    if (existing) {
      return res.status(400).json({ error: 'You are already enrolled in this course' });
    }

    // 2.5 Check prerequisites
    const { data: courseData } = await getSupabaseAdmin()
      .from('courses')
      .select('prerequisites')
      .eq('id', courseId)
      .single();
    
    if (courseData && courseData.prerequisites && courseData.prerequisites.length > 0) {
      const { data: completed } = await getSupabaseAdmin()
        .from('learning_events')
        .select('course_id')
        .eq('user_id', userId)
        .eq('event_type', 'course_completed')
        .in('course_id', courseData.prerequisites);
      
      const completedIds = completed?.map(c => c.course_id) || [];
      const allMet = courseData.prerequisites.every((id: string) => completedIds.includes(id));
      
      if (!allMet && !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
        return res.status(403).json({ error: 'Prerequisites not met for this course' });
      }
    }

    // 3. Insert enrollment using admin client (bypasses RLS)
    let assignedRole = 'student';
    if (role && role !== 'student') {
      if (['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
        assignedRole = role;
      }
    }

    const { data: enrollment, error: enrollError } = await getSupabaseAdmin()
      .from('enrollments')
      .insert([{
        user_id: userId,
        course_id: courseId,
        tenant_id: tenantId,
        role: assignedRole
      }])
      .select()
      .single();

    if (enrollError) throw enrollError;

    // 4. Create notification for the user
    const { data: course } = await getSupabaseAdmin()
      .from('courses')
      .select('title')
      .eq('id', courseId)
      .single();

    if (course) {
      await getSupabaseAdmin().rpc('create_notification', {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_title: 'Course Enrollment',
        p_message: `You have successfully enrolled in ${course.title}.`,
        p_type: 'success',
        p_category: 'course_update'
      });
    }

    res.status(201).json({ success: true, enrollment });
  } catch (err: any) {
    console.error('Error enrolling:', err);
    const errorMessage = err.message || err.error_description || 'Unknown error during enrollment';
    res.status(500).json({ error: errorMessage });
  }
});

// GDrive Asset Sync Endpoint
app.post('/api/sync/gdrive', authenticateUser, async (req: any, res: any) => {
  const { folderId, googleAccessToken } = req.body;
  const userId = req.user.id;

  try {
    // 1. Verify user is super_admin
    const { data: superAdminMembership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'super_admin');

    if (!superAdminMembership || superAdminMembership.length === 0) {
      return res.status(403).json({ error: 'Unauthorized: Super Admin access required' });
    }

    if (!folderId || !googleAccessToken) {
      return res.status(400).json({ error: 'Folder ID and Google Access Token are required.' });
    }

    const logs: string[] = [];
    const staticDir = path.join(process.cwd(), 'public', 'static-courses');
    
    // Ensure root directory exists
    if (!fs.existsSync(staticDir)) {
      await fsPromises.mkdir(staticDir, { recursive: true });
      logs.push(`Created directory: ${staticDir}`);
    }

    // Recursive download function
    const downloadFolder = async (folderId: string, currentPath: string) => {
      const driveApiUrl = `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents+and+trashed=false&fields=files(id,name,mimeType)`;
      const listResponse = await fetch(driveApiUrl, {
        headers: { 'Authorization': `Bearer ${googleAccessToken}` }
      });

      if (!listResponse.ok) {
        throw new Error(`GDrive API returned ${listResponse.status}: ${await listResponse.text()}`);
      }

      const listData = await listResponse.json();
      const files = listData.files || [];
      logs.push(`Found ${files.length} items in folder ${folderId}.`);

      for (const file of files) {
        if (file.mimeType === 'application/vnd.google-apps.folder') {
          const newPath = path.join(currentPath, file.name);
          if (!fs.existsSync(newPath)) {
            await fsPromises.mkdir(newPath, { recursive: true });
            logs.push(`Created directory: ${newPath}`);
          }
          await downloadFolder(file.id, newPath);
          continue;
        }

        // Only download common web assets for static courses
        const allowedExts = ['.html', '.htm', '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.json'];
        const ext = path.extname(file.name).toLowerCase();
        
        if (!allowedExts.includes(ext) && file.mimeType !== 'text/html') {
          logs.push(`Skipping unsupported file type: ${file.name}`);
          continue;
        }

        logs.push(`Downloading: ${file.name} to ${currentPath.replace(process.cwd(), '')}...`);
        
        const downloadUrl = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`;
        const fileResponse = await fetch(downloadUrl, {
          headers: { 'Authorization': `Bearer ${googleAccessToken}` }
        });

        if (!fileResponse.ok) {
          logs.push(`FAILED to download ${file.name}`);
          continue;
        }

        const buffer = await fileResponse.arrayBuffer();
        const destPath = path.join(currentPath, file.name);
        await fsPromises.writeFile(destPath, Buffer.from(buffer));
        logs.push(`SAVED: ${file.name}`);
      }
    };

    // Start recursive sync
    await downloadFolder(folderId, staticDir);

    res.json({ success: true, logs });
  } catch (err: any) {
    console.error('GDrive Sync Route Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GDrive Sync Verification Endpoint
app.get('/api/sync/verify', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'No authorization header' });
    
    const token = authHeader.split(' ')[1];
    const { data: { user }, error: authError } = await getSupabaseAdmin().auth.getUser(token);
    
    if (authError || !user) return res.status(401).json({ error: 'Invalid token' });

    // Check if user is super_admin
    const { data: membership } = await getSupabaseAdmin()
      .from('tenant_memberships')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'super_admin')
      .single();

    if (!membership) {
      // Fallback check on memberships table if tenant_memberships is not the right one
      // Based on other routes, it uses 'memberships'
      const { data: membershipAlt } = await getSupabaseAdmin()
        .from('memberships')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'super_admin')
        .single();
        
      if (!membershipAlt) {
        return res.status(403).json({ error: 'Only super admins can verify sync' });
      }
    }

    const { data: subCourses } = await getSupabaseAdmin()
      .from('sub_courses')
      .select('id, title, slug');

    const staticBaseDir = path.join(process.cwd(), 'public', 'static-courses');
    
    if (!fs.existsSync(staticBaseDir)) {
      return res.json({ success: true, results: [] });
    }

    const results = [];

    for (const sc of subCourses || []) {
      const scDir = path.join(staticBaseDir, sc.slug || sc.id);
      const hasFolder = fs.existsSync(scDir);
      const structPath = path.join(scDir, 'structure.json');
      const hasStructure = fs.existsSync(structPath);
      
      let structureInfo = 'Missing';
      let lessonCount = 0;
      if (hasStructure) {
        try {
          const content = fs.readFileSync(structPath, 'utf-8');
          const json = JSON.parse(content);
          lessonCount = Object.keys(json.lessons || {}).length;
          structureInfo = `Found (${lessonCount} lessons)`;
        } catch (e) {
          structureInfo = 'Invalid JSON';
        }
      }

      results.push({
        id: sc.id,
        title: sc.title,
        slug: sc.slug,
        hasFolder,
        structure: structureInfo,
        lessonCount
      });
    }

    res.json({ success: true, results });

  } catch (err: any) {
    console.error('Verify error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Bulk Import Users
app.post('/api/admin/bulk-import', authenticateUser, async (req: any, res: any) => {
  const { users, tenantId } = req.body;
  const userId = req.user.id;

  try {
    // 1. Check if user is admin of the tenant
    const { data: membership, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (memError || !['super_admin', 'school_admin'].includes(membership?.role)) {
      return res.status(403).json({ error: 'Unauthorized: Only admins can perform bulk imports' });
    }

    const results = { success: 0, errors: [] as any[] };

    for (const user of users) {
      try {
        const { email, password, fullName, role, grade } = user;
        const safeRole = (role === 'teacher' || role === 'parent') ? role : 'student';
        const securePassword = password || (crypto.randomBytes(6).toString('hex') + '!Aa1');
        
        // Create Auth User
        const { data: authData, error: authError } = await getSupabaseAdmin().auth.admin.createUser({
          email: email.toLowerCase(),
          password: securePassword,
          email_confirm: true,
          user_metadata: { full_name: fullName, role: safeRole }
        });

        if (authError) throw authError;

        const newUserId = authData.user.id;

        // Update Profile (Trigger creates it, we update)
        await new Promise(resolve => setTimeout(resolve, 200));
        await getSupabaseAdmin().from('profiles').update({ grade, role: safeRole }).eq('id', newUserId);

        // Add Membership
        await getSupabaseAdmin().from('memberships').insert([{
          user_id: newUserId,
          tenant_id: tenantId,
          role: safeRole
        }]);

        results.success++;
      } catch (err: any) {
        results.errors.push({ email: user.email, error: err.message });
      }
    }

    // Log import
    await getSupabaseAdmin().from('bulk_import_logs').insert([{
      tenant_id: tenantId,
      imported_by: userId,
      total_records: users.length,
      success_count: results.success,
      error_count: results.errors.length,
      errors: results.errors
    }]);

    res.json({ success: true, results });
  } catch (err: any) {
    console.error('Error in bulk import:', err);
    res.status(500).json({ error: err.message });
  }
});

// List Parents with Phone Search
app.get('/api/admin/parents', authenticateUser, async (req: any, res: any) => {
  const { tenantId, phone } = req.query;
  const userId = req.user.id;

  try {
    // Check admin
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    let query = getSupabaseAdmin()
      .from('profiles')
      .select('*')
      .eq('role', 'parent');

    if (phone) {
      query = query.ilike('phone', `%${phone}%`);
    }

    const { data: parents, error } = await query.limit(50);
    if (error) throw error;

    res.json({ success: true, parents });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Link Parent and Student
app.post('/api/admin/link-parent-student', authenticateUser, async (req: any, res: any) => {
  const { parentId, studentId, tenantId } = req.body;
  const userId = req.user.id;

  try {
    // Check admin
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!membership || !['super_admin', 'school_admin'].includes(membership?.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Verify target student has membership in tenant
    const { data: studentMember } = await getSupabaseAdmin()
      .from('memberships')
      .select('id')
      .eq('user_id', studentId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!studentMember && membership.role !== 'super_admin') {
      return res.status(403).json({ error: 'Target student does not belong to this school tenant' });
    }

    // Update student profile with parent_id
    const { error: updateError } = await getSupabaseAdmin()
      .from('profiles')
      .update({ parent_id: parentId })
      .eq('id', studentId);

    if (updateError) throw updateError;

    // Add to parent_student table
    const { error: linkError } = await getSupabaseAdmin()
      .from('parent_student')
      .upsert([{
        parent_id: parentId,
        student_id: studentId,
        tenant_id: tenantId
      }]);

    if (linkError) throw linkError;

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Reset Password for User (Hardened against Cross-Tenant IDOR)
app.post('/api/admin/reset-password', authenticateUser, async (req: any, res: any) => {
  const { targetUserId, tenantId } = req.body;
  const userId = req.user.id;

  try {
    if (!tenantId || !targetUserId) {
      return res.status(400).json({ error: 'tenantId and targetUserId are required' });
    }

    // 1. Check caller's admin status in the target tenant
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!membership || !['super_admin', 'school_admin'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Admin role required for this school' });
    }

    // 2. Cross-Tenant IDOR Guard: target user MUST belong to the exact same tenant
    const { data: targetMembership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', targetUserId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!targetMembership) {
      return res.status(403).json({ error: 'Unauthorized: Target user is not a member of your school' });
    }

    // 3. Hierarchy Guard: school_admin cannot reset another school_admin or super_admin
    if (membership.role === 'school_admin' && ['super_admin', 'school_admin'].includes(targetMembership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Cannot reset passwords for administrative accounts' });
    }

    const { data: targetUser } = await getSupabaseAdmin().auth.admin.getUserById(targetUserId);
    if (!targetUser?.user) return res.status(404).json({ error: 'User not found' });

    // Generate password reset link
    const { data, error } = await getSupabaseAdmin().auth.admin.generateLink({
      type: 'recovery',
      email: targetUser.user.email!,
    });

    if (error) throw error;

    const actionLink = data.properties?.action_link;

    if (process.env.RESEND_API_KEY && targetUser.user.email) {
      await sendEmail({
        to: targetUser.user.email,
        subject: 'إعادة تعيين كلمة المرور - LMS Yemen',
        html: `<p>مرحباً، تم إنشاء رابط لإعادة تعيين كلمة مرور حسابك في منصة اليمن التعليمية:</p><p><a href="${actionLink}">اضغط هنا لتعيين كلمة مرور جديدة</a></p>`
      });
    }

    const isSuperAdmin = membership.role === 'super_admin';
    const isDev = process.env.NODE_ENV !== 'production';

    res.json({
      success: true,
      message: 'Password reset link processed successfully',
      resetLink: (isSuperAdmin || isDev) ? actionLink : undefined
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create Subscription (Protected against unauthorized activation)
app.post('/api/subscriptions', authenticateUser, async (req: any, res: any) => {
  const { tenantId, planName } = req.body;
  const userId = req.user.id;

  try {
    // Only super_admin or tenant school_admin can manually assign subscriptions
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    const isSuperAdmin = req.user?.user_metadata?.role === 'super_admin';
    const isSchoolAdmin = membership?.role === 'school_admin' || membership?.role === 'super_admin';

    if (!isSuperAdmin && !isSchoolAdmin) {
      return res.status(403).json({ error: 'Subscriptions must be activated via verified voucher codes or school licenses' });
    }

    // Calculate end date (30 days from now for monthly plans)
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 30);

    const { data, error } = await getSupabaseAdmin()
      .from('subscriptions')
      .insert([{
        user_id: userId,
        tenant_id: tenantId,
        plan_name: planName,
        status: 'active',
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString()
      }])
      .select()
      .single();

    if (error) throw error;

    res.json({ success: true, subscription: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get Global Leaderboard
app.get('/api/leaderboard', authenticateUser, async (req: any, res: any) => {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('user_stats')
      .select(`
        user_id,
        total_xp,
        level,
        profiles (
          full_name,
          avatar_url
        )
      `)
      .order('total_xp', { ascending: false })
      .limit(10);
    
    if (error) throw error;

    res.json({ success: true, leaderboard: data });
  } catch (err: any) {
    console.error('Error fetching leaderboard:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get My Enrollments and Progress
app.get('/api/my-enrollments', authenticateUser, async (req: any, res: any) => {
  const { tenantId } = req.query;
  const userId = req.user.id;

  try {
    const [enrollRes, progressRes] = await Promise.all([
      getSupabaseAdmin()
        .from('enrollments')
        .select('course_id')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId),
      getSupabaseAdmin()
        .from('user_progress')
        .select('lesson_id, status')
        .eq('user_id', userId)
    ]);
    
    if (enrollRes.error) throw enrollRes.error;
    if (progressRes.error) throw progressRes.error;

    res.json({ 
      success: true, 
      enrollments: enrollRes.data.map(e => e.course_id),
      progress: progressRes.data
    });
  } catch (err: any) {
    console.error('Error fetching enrollments:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get My Enrolled Courses with Progress
app.get('/api/my-courses', authenticateUser, async (req: any, res: any) => {
  const { tenantId } = req.query;
  const userId = req.user.id;

  try {
    // 1. Get enrollments and courses
    const { data: enrollments, error: enrollError } = await getSupabaseAdmin()
      .from('enrollments')
      .select('course_id, courses!inner(*)')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .neq('courses.status', 'inactive');
    
    if (enrollError) throw enrollError;

    // 2. For each course, get total lessons and completed lessons
    const coursesWithProgress = await Promise.all(enrollments.map(async (e: any) => {
      const course = e.courses;
      if (!course) return null;

      // Get all lesson IDs for this course
      const { data: modules } = await getSupabaseAdmin()
        .from('modules')
        .select('lessons(id)')
        .eq('course_id', course.id);
      
      const allLessonIds = modules?.flatMap(m => m.lessons.map((l: any) => l.id)) || [];
      const totalLessons = allLessonIds.length;

      // Get completed lessons for this user in this course
      let completedLessons = 0;
      if (totalLessons > 0) {
        const { count } = await getSupabaseAdmin()
          .from('user_progress')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'completed')
          .in('lesson_id', allLessonIds);
        
        completedLessons = count || 0;
      }

      return {
        ...course,
        total_lessons: totalLessons,
        completed_lessons: completedLessons,
        progress_percent: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0
      };
    }));

    res.json({ success: true, courses: coursesWithProgress.filter(Boolean) });
  } catch (err: any) {
    console.error('Error fetching enrolled courses:', err);
    res.status(500).json({ error: err.message });
  }
});

// Create Course Action
app.post('/api/courses', authenticateUser, async (req: any, res: any) => {
  const { title, description, img_url, slug, tenantId, prerequisites = [], grade, subject } = req.body;
  const userId = req.user.id;

  try {
    // 1. Verify user is admin or teacher
    const { data: membership, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('*')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (memError || !membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Only admins and teachers can create courses' });
    }

    // 2. Create Course
    const { data: courseData, error: courseError } = await getSupabaseAdmin()
      .from('courses')
      .insert({
        title,
        description,
        img_url,
        slug,
        tenant_id: tenantId,
        prerequisites,
        grade,
        subject
      })
      .select()
      .single();
    
    if (courseError) throw courseError;

    // 3. Notify all students in the tenant
    const { data: students } = await getSupabaseAdmin()
      .from('memberships')
      .select('user_id')
      .eq('tenant_id', tenantId)
      .eq('role', 'student');

    if (students && students.length > 0) {
      const notifications = students.map(student => ({
        tenant_id: tenantId,
        user_id: student.user_id,
        title: 'New Course Available',
        message: `A new course "${title}" has been added.`,
        type: 'info'
      }));

      await getSupabaseAdmin()
        .from('notifications')
        .insert(notifications);
    }

    res.status(201).json({ success: true, course: courseData });
  } catch (err: any) {
    console.error('Error creating course:', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/courses/:id', authenticateUser, async (req: any, res: any) => {
  try {
    const { id } = req.params;
    const { title, description, img_url, tenantId, prerequisites, grade, subject } = req.body;
    const userId = req.user.id;

    // Check admin
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();
      
    if (!membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized to edit courses in this school' });
    }

    // Check if course belongs to tenant
    const { data: course, error: fetchError } = await getSupabaseAdmin()
      .from('courses')
      .select('id')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (fetchError || !course) {
      return res.status(404).json({ error: 'Course not found or access denied.' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('courses')
      .update({
        title,
        description,
        img_url,
        prerequisites,
        grade,
        subject
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, course: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create Module Action
app.post('/api/modules', authenticateUser, async (req: any, res: any) => {
  const { title, courseId, tenantId, orderIndex, img_url, slug, metadata } = req.body;
  const userId = req.user.id;

  try {
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('modules')
      .insert([{
        title,
        course_id: courseId,
        order_index: orderIndex || 0,
        img_url,
        slug,
        metadata: metadata || {}
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, module: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create Lesson Action
app.post('/api/lessons', authenticateUser, async (req: any, res: any) => {
  const { title, moduleId, tenantId, orderIndex, img_url, slug, metadata } = req.body;
  const userId = req.user.id;

  try {
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('lessons')
      .insert([{
        title,
        module_id: moduleId,
        order_index: orderIndex || 0,
        img_url,
        slug,
        metadata: metadata || {}
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, lesson: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update Module Action (Protected against cross-tenant defacement)
app.put('/api/modules/:id', authenticateUser, async (req: any, res: any) => {
  const { id } = req.params;
  const { title, orderIndex, img_url, slug, metadata, tenantId } = req.body;
  const userId = req.user.id;

  try {
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Cross-tenant verification: verify module belongs to a course owned by this tenant
    const { data: modCheck } = await getSupabaseAdmin()
      .from('modules')
      .select('course_id, courses(tenant_id)')
      .eq('id', id)
      .maybeSingle();

    if (modCheck?.courses && modCheck.courses.tenant_id !== tenantId) {
      return res.status(403).json({ error: 'Unauthorized: Module belongs to another school' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('modules')
      .update({ title, order_index: orderIndex, img_url, slug, metadata })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, module: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update Lesson Action (Protected against cross-tenant defacement)
app.put('/api/lessons/:id', authenticateUser, async (req: any, res: any) => {
  const { id } = req.params;
  const { title, orderIndex, img_url, slug, metadata, tenantId } = req.body;
  const userId = req.user.id;

  try {
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Cross-tenant verification: verify lesson belongs to a module/course owned by this tenant
    const { data: lesCheck } = await getSupabaseAdmin()
      .from('lessons')
      .select('module_id, modules(course_id, courses(tenant_id))')
      .eq('id', id)
      .maybeSingle();

    const lessonTenant = lesCheck?.modules?.courses?.tenant_id;
    if (lessonTenant && lessonTenant !== tenantId) {
      return res.status(403).json({ error: 'Unauthorized: Lesson belongs to another school' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('lessons')
      .update({ title, order_index: orderIndex, img_url, slug, metadata })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, lesson: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Generate Demo Action
app.post('/api/demo', authenticateUser, async (req: any, res: any) => {
  const { tenantId } = req.body;
  const userId = req.user.id;

  try {
    // 1. Verify user is admin or teacher
    const { data: membership, error: memError } = await getSupabaseAdmin()
      .from('memberships')
      .select('*')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (memError || !membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Only admins and teachers can generate demo courses' });
    }

    // Fetch activity types for mapping
    const { data: types } = await getSupabaseAdmin().from('activity_types').select('*');
    const typeMap = (types || []).reduce((acc: any, t) => ({ ...acc, [t.name]: t.id }), {});

    // 2. Create Course
    const { data: courseData, error: courseError } = await getSupabaseAdmin()
      .from('courses')
      .insert({
        title: 'Gamification Demo Course',
        description: 'A demo course to test XP, levels, and badges.',
        img_url: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=60',
        slug: 'gamification-demo-course',
        tenant_id: tenantId
      })
      .select()
      .single();
    
    if (courseError) throw courseError;

    // 3. Create Module 1
    const { data: module1, error: module1Error } = await getSupabaseAdmin()
      .from('modules')
      .insert({
        course_id: courseData.id,
        title: 'Introduction to Gamification',
        slug: 'intro-to-gamification',
        img_url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&auto=format&fit=crop&q=60',
        order_index: 0
      })
      .select()
      .single();
    
    if (module1Error) throw module1Error;

    // 4. Create Welcome Lesson
    const { data: welcomeLesson, error: welcomeError } = await getSupabaseAdmin()
      .from('lessons')
      .insert({
        module_id: module1.id,
        title: 'Welcome to the Platform',
        slug: 'welcome-to-platform',
        img_url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=60',
        order_index: 0
      })
      .select()
      .single();

    if (welcomeError) throw welcomeError;

    await getSupabaseAdmin().from('activities').insert({
      parent_id: welcomeLesson.id,
      parent_type: 'lesson',
      type_id: typeMap['html'],
      title: 'Welcome Letter',
      data: { html: '<h1>Welcome!</h1><p>We are excited to have you here. This course will teach you how to use our gamification features.</p>' },
      order_index: 0
    });

    // 5. Create Lesson 1.1
    const { data: lesson1, error: lesson1Error } = await getSupabaseAdmin()
      .from('lessons')
      .insert({
        module_id: module1.id,
        title: 'The Power of XP',
        order_index: 1
      })
      .select()
      .single();

    if (lesson1Error) throw lesson1Error;

    // 5. Create Blocks for Lesson 1.1
    await getSupabaseAdmin().from('activities').insert([
      {
        parent_id: lesson1.id,
        parent_type: 'lesson',
        type_id: typeMap['video'],
        title: 'Introduction Video',
        data: { video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        order_index: 0
      },
      {
        parent_id: lesson1.id,
        parent_type: 'lesson',
        type_id: typeMap['html'],
        title: 'What is XP?',
        data: { html: 'XP (Experience Points) are the backbone of any gamified system. They provide immediate feedback for effort.' },
        order_index: 1
      },
      {
        parent_id: lesson1.id,
        parent_type: 'lesson',
        type_id: typeMap['quiz'],
        title: 'XP Quiz',
        data: {
          questions: [
            {
              question: 'What does XP stand for?',
              options: ['X-tra Power', 'Experience Points', 'Xylophone Player', 'Xenon Particle'],
              correctAnswer: 1
            }
          ]
        },
        order_index: 2
      }
    ]);

    // 6. Create Module 2
    const { data: module2, error: module2Error } = await getSupabaseAdmin()
      .from('modules')
      .insert({
        course_id: courseData.id,
        title: 'Advanced Mechanics',
        order_index: 1
      })
      .select()
      .single();
    
    if (module2Error) throw module2Error;

    // 7. Create Lesson 2.1
    const { data: lesson2, error: lesson2Error } = await getSupabaseAdmin()
      .from('lessons')
      .insert({
        module_id: module2.id,
        title: 'Leaderboards and Badges',
        order_index: 0
      })
      .select()
      .single();

    if (lesson2Error) throw lesson2Error;

    // 8. Create Blocks for Lesson 2.1
    await getSupabaseAdmin().from('activities').insert([
      {
        parent_id: lesson2.id,
        parent_type: 'lesson',
        type_id: typeMap['html'],
        title: 'About Badges',
        data: { html: 'Badges are visual representations of achievements. They can be used to signal mastery or participation.' },
        order_index: 0
      },
      {
        parent_id: lesson2.id,
        parent_type: 'lesson',
        type_id: typeMap['quiz'],
        title: 'Mechanics Knowledge Check',
        data: {
          questions: [
            {
              question: 'Which of these is a common gamification element?',
              options: ['Badges', 'Leaderboards', 'Levels', 'All of the above'],
              correctAnswer: 3
            }
          ]
        },
        order_index: 1
      }
    ]);

    // 9. Create Module 3
    const { data: module3, error: module3Error } = await getSupabaseAdmin()
      .from('modules')
      .insert({
        course_id: courseData.id,
        title: 'Mastery & Beyond',
        order_index: 2
      })
      .select()
      .single();
    
    if (module3Error) throw module3Error;

    // 10. Create Lesson 3.1
    const { data: lesson3, error: lesson3Error } = await getSupabaseAdmin()
      .from('lessons')
      .insert({
        module_id: module3.id,
        title: 'Final Challenge',
        order_index: 0
      })
      .select()
      .single();

    if (lesson3Error) throw lesson3Error;

    await getSupabaseAdmin().from('activities').insert([
      {
        parent_id: lesson3.id,
        parent_type: 'lesson',
        type_id: typeMap['html'],
        title: 'Preparation',
        data: { html: '<h1>Final Quiz</h1><p>Prove your mastery of gamification concepts.</p>' },
        order_index: 0
      },
      {
        parent_id: lesson3.id,
        parent_type: 'lesson',
        type_id: typeMap['quiz'],
        title: 'Final Exam',
        data: {
          questions: [
            {
              question: 'What is the primary goal of gamification?',
              options: ['To make everything a game', 'To increase engagement and motivation', 'To replace traditional learning', 'To give out free prizes'],
              correctAnswer: 1
            },
            {
              question: 'Which element provides immediate feedback?',
              options: ['Badges', 'XP', 'Leaderboards', 'Levels'],
              correctAnswer: 1
            }
          ]
        },
        order_index: 1
      }
    ]);

    // 11. Notify students
    const { data: students } = await getSupabaseAdmin()
      .from('memberships')
      .select('user_id')
      .eq('tenant_id', tenantId)
      .eq('role', 'student');

    if (students && students.length > 0) {
      const notifications = students.map(student => ({
        tenant_id: tenantId,
        user_id: student.user_id,
        title: 'Demo Course Available',
        message: `A new demo course has been generated.`,
        type: 'info'
      }));

      await getSupabaseAdmin()
        .from('notifications')
        .insert(notifications);
    }

    res.status(201).json({ success: true, course: courseData });
  } catch (err: any) {
    console.error('Error generating demo:', err);
    res.status(500).json({ error: err.message });
  }
});

// Unified LMS Event Endpoint
app.post('/api/events', authenticateUser, async (req: any, res: any) => {
  const { 
    eventType, // 'lesson_completed', 'quiz_passed', etc.
    entityType, // 'lesson', 'quiz', 'course'
    entityId,
    courseId,
    metadata = {},
    tenantId,
    isPublic = false,
    score,
    maxScore,
    duration
  } = req.body;
  const userId = req.user.id;

  try {
    const results: any = {
      xapi: null,
      gamification: null,
      webhooks: []
    };

    // 1. Track xAPI Statement
    let verb: 'start' | 'end' | 'score' | 'store' = 'store';
    if (eventType.includes('start')) verb = 'start';
    else if (eventType.includes('completed') || eventType.includes('passed')) verb = 'end';
    else if (score !== undefined) verb = 'score';

    const xapiParams: any = {
      p_activity_id: entityId || courseId || 'system',
      p_activity_type: entityType,
      p_tenant_id: tenantId,
      p_metadata: metadata,
      p_is_public: isPublic,
      p_user_id: userId,
      p_connectivity_mode: metadata?.connectivity_mode || 'online',
      p_asset_source: metadata?.asset_source || 'online_r2',
    };

    if (verb === 'score') {
      xapiParams.p_score = score;
      xapiParams.p_max_score = maxScore || 100;
      const { data: xid } = await getSupabaseAdmin().rpc('xapi_score', xapiParams);
      results.xapi = xid;
    } else if (verb === 'end') {
      xapiParams.p_success = eventType.includes('passed') || metadata.passed;
      xapiParams.p_completion = true;
      xapiParams.p_duration = duration;
      const { data: xid } = await getSupabaseAdmin().rpc('xapi_end', xapiParams);
      results.xapi = xid;
    } else {
      xapiParams.p_verb = verb;
      const { data: xid } = await getSupabaseAdmin().rpc('xapi_store', xapiParams);
      results.xapi = xid;
    }

    // 2. Track Gamification
    const { data: gSuccess, error: gError } = await getSupabaseAdmin().rpc('track_learning_event', {
      p_user_id: userId,
      p_event_type: eventType,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_course_id: courseId,
      p_metadata: metadata,
      p_org_id: tenantId || userId
    });
    results.gamification = gSuccess;

    // 3. Trigger Webhooks/Integrations
    if (tenantId) {
      const { data: integrations } = await getSupabaseAdmin()
        .from('integrations')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('is_active', true);

      if (integrations && integrations.length > 0) {
        for (const integration of integrations) {
          // Check if this integration listens to this event type
          const events = integration.events || [];
          if (events.includes(eventType) || events.includes('*')) {
            try {
              const response = await fetch(integration.endpoint_url, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(integration.api_key ? { 'Authorization': `Bearer ${integration.api_key}` } : {})
                },
                body: JSON.stringify({
                  event: eventType,
                  user_id: userId,
                  entity_type: entityType,
                  entity_id: entityId,
                  course_id: courseId,
                  score,
                  metadata,
                  timestamp: new Date().toISOString()
                })
              });

              const syncStatus = response.ok ? 'success' : 'failed';
              const responseText = await response.text();
              
              await getSupabaseAdmin().from('sync_logs').insert([{
                integration_id: integration.id,
                event_type: eventType,
                status: syncStatus,
                request_payload: req.body,
                response_payload: { status: response.status, body: responseText },
                error_message: response.ok ? null : `HTTP Error ${response.status}`
              }]);

              results.webhooks.push({ id: integration.id, status: syncStatus });
            } catch (webhookErr: any) {
              console.error(`Webhook failed for ${integration.name}:`, webhookErr);
              results.webhooks.push({ id: integration.id, status: 'error', error: webhookErr.message });
            }
          }
        }
      }
    }

    res.json({ success: true, results });
  } catch (err: any) {
    console.error('Unified Event Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// xAPI Lite Endpoints (Controlled by Feature Manager: student-tracking)
app.post('/api/xapi/start', authenticateUser, requireTracking, async (req: any, res: any) => {
  const {
    activityId, activityType, tenantId, metadata, isPublic,
    clientStatementId, sessionId, connectivityMode, assetSource, occurredAt, verbIri, objectIri, contextExtensions,
  } = req.body;
  const userId = req.user.id;

  try {
    const admin = getSupabaseAdmin();
    const resolvedSessionId = await resolveSessionUuid(admin, sessionId);
    const { data, error } = await admin.rpc('xapi_start', {
      p_activity_id: activityId,
      p_activity_type: activityType,
      p_tenant_id: tenantId,
      p_metadata: metadata || {},
      p_is_public: isPublic || false,
      p_user_id: userId,
      p_client_statement_id: clientStatementId || null,
      p_session_id: resolvedSessionId,
      p_connectivity_mode: connectivityMode || 'online',
      p_asset_source: assetSource || 'online_r2',
      p_occurred_at: occurredAt || null,
      p_verb_iri: verbIri || null,
      p_object_iri: objectIri || null,
      p_context_extensions: contextExtensions || {},
    });

    if (error) throw error;
    res.status(201).json({ success: true, id: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/xapi/end', authenticateUser, requireTracking, async (req: any, res: any) => {
  const {
    activityId, activityType, success, completion, duration, tenantId, metadata, isPublic,
    clientStatementId, sessionId, connectivityMode, assetSource, occurredAt, verbIri, objectIri, contextExtensions,
  } = req.body;
  const userId = req.user.id;

  try {
    const admin = getSupabaseAdmin();
    const resolvedSessionId = await resolveSessionUuid(admin, sessionId);
    const { data, error } = await admin.rpc('xapi_end', {
      p_activity_id: activityId,
      p_activity_type: activityType,
      p_success: success,
      p_completion: completion,
      p_duration: duration,
      p_tenant_id: tenantId,
      p_metadata: metadata || {},
      p_is_public: isPublic || false,
      p_user_id: userId,
      p_client_statement_id: clientStatementId || null,
      p_session_id: resolvedSessionId,
      p_connectivity_mode: connectivityMode || 'online',
      p_asset_source: assetSource || 'online_r2',
      p_occurred_at: occurredAt || null,
      p_verb_iri: verbIri || null,
      p_object_iri: objectIri || null,
      p_context_extensions: contextExtensions || {},
    });

    if (error) throw error;
    res.status(201).json({ success: true, id: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/xapi/score', authenticateUser, requireTracking, async (req: any, res: any) => {
  const {
    activityId, score, maxScore, activityType, tenantId, metadata, isPublic,
    clientStatementId, sessionId, connectivityMode, assetSource, occurredAt, verbIri, objectIri, contextExtensions,
  } = req.body;
  const userId = req.user.id;

  try {
    const admin = getSupabaseAdmin();
    const resolvedSessionId = await resolveSessionUuid(admin, sessionId);
    const { data, error } = await admin.rpc('xapi_score', {
      p_activity_id: activityId,
      p_score: score,
      p_max_score: maxScore || 100,
      p_activity_type: activityType,
      p_tenant_id: tenantId,
      p_metadata: metadata || {},
      p_is_public: isPublic || false,
      p_user_id: userId,
      p_client_statement_id: clientStatementId || null,
      p_session_id: resolvedSessionId,
      p_connectivity_mode: connectivityMode || 'online',
      p_asset_source: assetSource || 'online_r2',
      p_occurred_at: occurredAt || null,
      p_verb_iri: verbIri || null,
      p_object_iri: objectIri || null,
      p_context_extensions: contextExtensions || {},
    });

    if (error) throw error;
    res.status(201).json({ success: true, id: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/xapi/store', authenticateUser, requireTracking, async (req: any, res: any) => {
  const {
    activityId, verb, activityType, tenantId, metadata, isPublic,
    clientStatementId, sessionId, connectivityMode, assetSource, occurredAt, verbIri, objectIri, contextExtensions,
    score, maxScore, success, completion, duration,
  } = req.body;
  const userId = req.user.id;

  try {
    const admin = getSupabaseAdmin();
    const resolvedSessionId = await resolveSessionUuid(admin, sessionId);
    const { data, error } = await admin.rpc('xapi_store', {
      p_activity_id: activityId,
      p_verb: verb,
      p_activity_type: activityType,
      p_tenant_id: tenantId,
      p_metadata: metadata || {},
      p_is_public: isPublic || false,
      p_user_id: userId,
      p_client_statement_id: clientStatementId || null,
      p_session_id: resolvedSessionId,
      p_connectivity_mode: connectivityMode || 'online',
      p_asset_source: assetSource || 'online_r2',
      p_occurred_at: occurredAt || null,
      p_verb_iri: verbIri || null,
      p_object_iri: objectIri || null,
      p_context_extensions: contextExtensions || {},
      p_score: score ?? null,
      p_max_score: maxScore ?? null,
      p_success: success ?? null,
      p_completion: completion ?? null,
      p_duration: duration ?? null,
    });

    if (error) throw error;
    res.status(201).json({ success: true, id: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/xapi/public', async (req: any, res: any) => {
  const { activityId } = req.query;

  try {
    let query = getSupabaseAdmin()
      .from('xapi_statements')
      .select('*, profiles(full_name, avatar_url)')
      .eq('is_public', true)
      .order('created_at', { ascending: false });

    if (activityId) {
      query = query.eq('activity_id', activityId);
    }

    const { data, error } = await query.limit(50);

    if (error) {
      // If the table doesn't exist or relationship is missing, just return an empty array for now.
      if (error.code === 'PGRST205' || error.code === 'PGRST200') {
        return res.json({ success: true, statements: [] });
      }
      throw error;
    }
    res.json({ success: true, statements: data });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Integrations & Sync Endpoints
app.post('/api/integrations', authenticateUser, async (req: any, res: any) => {
  const { name, provider, endpointUrl, apiKey, events, tenantId } = req.body;
  const userId = req.user.id;

  try {
    // Verify admin role
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!membership || !['super_admin', 'school_admin'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Only admins can manage integrations' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('integrations')
      .insert([{
        name,
        provider,
        endpoint_url: endpointUrl,
        api_key: apiKey,
        events: events || [],
        tenant_id: tenantId,
        created_by: userId
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, integration: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sync/trigger', authenticateUser, async (req: any, res: any) => {
  const { integrationId, eventType, payload } = req.body;
  const userId = req.user.id;

  try {
    const { data: integration, error: intError } = await getSupabaseAdmin()
      .from('integrations')
      .select('*')
      .eq('id', integrationId)
      .single();

    if (intError || !integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    let syncStatus = 'failed';
    let errorMessage = null;
    let responsePayload = null;

    try {
      // Actual external sync
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (integration.api_key) {
        headers['Authorization'] = `Bearer ${integration.api_key}`;
      }

      const response = await fetch(integration.endpoint_url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event: eventType,
          data: payload,
          timestamp: new Date().toISOString()
        })
      });

      const responseText = await response.text();
      try {
        responsePayload = JSON.parse(responseText);
      } catch (e) {
        responsePayload = { raw: responseText };
      }

      if (response.ok) {
        syncStatus = 'success';
      } else {
        errorMessage = `HTTP Error: ${response.status} ${response.statusText}`;
      }
    } catch (fetchError: any) {
      errorMessage = fetchError.message || 'Connection failed';
    }

    const { data: log, error: logError } = await getSupabaseAdmin()
      .from('sync_logs')
      .insert([{
        integration_id: integrationId,
        event_type: eventType,
        status: syncStatus,
        request_payload: payload,
        response_payload: responsePayload,
        error_message: errorMessage
      }])
      .select()
      .single();

    if (logError) throw logError;

    res.json({ success: syncStatus === 'success', log });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Test Webhook Endpoint (For testing integrations)
app.post('/api/test-webhook', (req: any, res: any) => {
  console.log('Received Test Webhook:', req.body);
  console.log('Headers:', req.headers);
  
  // Simulate processing time
  setTimeout(() => {
    res.status(200).json({ 
      received: true, 
      message: 'Webhook processed successfully',
      echo: req.body 
    });
  }, 500);
});

// User Hierarchy Endpoints
app.get('/api/managed-users', authenticateUser, async (req: any, res: any) => {
  const userId = req.user.id;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('profiles')
      .select('*')
      .eq('parent_id', userId);

    if (error) throw error;
    res.json({ success: true, users: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Notification Preferences Endpoints
app.get('/api/notification-preferences', authenticateUser, async (req: any, res: any) => {
  const userId = req.user.id;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    
    // If no preferences found, return defaults
    if (!data) {
      return res.json({
        system_announcements: true,
        course_updates: true,
        new_badges: true,
        parent_alerts: true
      });
    }

    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notification-preferences', authenticateUser, async (req: any, res: any) => {
  const userId = req.user.id;
  const { system_announcements, course_updates, new_badges, parent_alerts } = req.body;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('notification_preferences')
      .upsert({
        user_id: userId,
        system_announcements,
        course_updates,
        new_badges,
        parent_alerts,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, preferences: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Sub Courses --
app.post("/api/sub-courses", authenticateUser, async (req, res) => {
  const { title, courseId, tenantId, orderIndex, slug, img_url, metadata } = req.body;
  if (!title || !courseId || !tenantId) return res.status(400).json({ error: "Missing required fields" });

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('sub_courses')
      .insert({
        title,
        course_id: courseId,
        order_index: orderIndex || 0,
        slug: slug || title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
        img_url,
        metadata: metadata || {}
      })
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, subCourse: data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/sub-courses/:id", authenticateUser, async (req, res) => {
  const { id } = req.params;
  const { title, orderIndex, slug, img_url, metadata } = req.body;

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('sub_courses')
      .update({
        title,
        order_index: orderIndex,
        slug,
        img_url,
        metadata
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, subCourse: data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/courses-full/:slug", authenticateUser, async (req, res) => {
  const slug = String(req.params.slug || '').trim();
  
  try {
    // Get course by slug or ID
    const isUUID = UUID_RE.test(slug);
    if (!isUUID && !SAFE_IDENTIFIER_RE.test(slug)) {
      return res.status(400).json({ error: 'Invalid course identifier format' });
    }
    
    let query = getSupabaseAdmin().from('courses').select('*');
    if (isUUID) {
      query = query.or(`slug.eq.${slug},id.eq.${slug}`);
    } else {
      query = query.or(`slug.eq."${slug}",metadata->>htmlfolder.eq."${slug}"`);
    }
    
    let { data: course, error: courseError } = await query.single();

    // If not found in courses, check if it's a subcourse ID or slug
    if (!course) {
      let scQuery = getSupabaseAdmin().from('sub_courses').select('course_id');
      if (isUUID) {
        scQuery = scQuery.or(`slug.eq.${slug},id.eq.${slug}`);
      } else {
        scQuery = scQuery.eq('slug', slug);
      }
      
      const { data: subCourse } = await scQuery.maybeSingle();
      
      if (subCourse) {
        const { data: parentCourse } = await getSupabaseAdmin()
          .from('courses')
          .select('*')
          .eq('id', subCourse.course_id)
          .single();
        course = parentCourse;
        courseError = null; // Clear the previous error since we found it
      }
    }

    if (!course) return res.status(404).json({ error: "Course not found" });

    // Fetch permissions for this course
    const { data: permissions } = await getSupabaseAdmin()
      .from('course_permissions')
      .select('*')
      .eq('course_id', course.id);

    // Get subcourses, modules, and lessons
    const { data: subCourses } = await getSupabaseAdmin()
      .from('sub_courses')
      .select('*, modules(*, lessons(*))')
      .eq('course_id', course.id)
      .order('order_index', { ascending: true });

    // Sort lessons within modules
    const subCoursesWithSortedLessons = subCourses?.map(sc => ({
      ...sc,
      modules: sc.modules.map((m: any) => ({
        ...m,
        lessons: m.lessons.sort((a: any, b: any) => a.order_index - b.order_index)
      }))
    })) || [];

    // Also get modules that don't have a sub_course_id
    const { data: directModules } = await getSupabaseAdmin()
      .from('modules')
      .select('*, lessons(*)')
      .eq('course_id', course.id)
      .is('sub_course_id', null)
      .order('order_index', { ascending: true });

    const directModulesWithSortedLessons = directModules?.map(m => ({
      ...m,
      lessons: m.lessons.sort((a: any, b: any) => a.order_index - b.order_index)
    })) || [];

    res.json({ 
      success: true, 
      course, 
      permissions: permissions || [],
      subCourses: subCoursesWithSortedLessons,
      directModules: directModulesWithSortedLessons
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ── Course V2 Lightweight Structure API ──
app.get("/api/course-v2/:slug/structure", contentReadLimiter, async (req: any, res: any) => {
  const { slug } = req.params;
  try {
    const supabaseAdmin = getSupabaseAdmin();

    // ── Academic-year versioning ──────────────────────────────────────────
    // Resolve which year's version of this course to serve. Fails open: when
    // the versioning tables are absent this returns DEFAULT_ACADEMIC_YEAR and
    // every query below behaves exactly as it did before versioning existed.
    const { year: academicYear, explicit: yearExplicit } = await resolveYearContext(req, supabaseAdmin);

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);

    // 1) Year-scoped resolution through course_year_map (falls back to slug).
    const resolved = isUUID ? null : await resolveCourseForYear(supabaseAdmin, slug, academicYear);
    let course: any = resolved?.course || null;

    if (!course) {
      // Legacy / UUID path (unchanged behaviour).
      let query = supabaseAdmin.from('courses').select('id, title, subject, slug, is_global, img_url, metadata');
      if (isUUID) query = query.or(`slug.eq.${slug},id.eq.${slug}`);
      else query = query.or(`slug.eq.${slug},metadata->>htmlfolder.eq.${slug}`);

      const { data: legacyCourse } = await query.single();
      course = legacyCourse || null;
    }
    if (!course) {
      const scQuery = isUUID
        ? supabaseAdmin.from('sub_courses').select('course_id').or(`slug.eq.${slug},id.eq.${slug}`)
        : supabaseAdmin.from('sub_courses').select('course_id').eq('slug', slug);
      const { data: sc } = await scQuery.maybeSingle();
      if (sc) {
        const { data: pc } = await supabaseAdmin.from('courses').select('id, title, subject, slug, is_global, img_url, metadata').eq('id', sc.course_id).single();
        course = pc;
      }
    }
    if (!course) return res.status(404).json({ error: "Course not found" });

    const masterCode = course.metadata?.parent_subject_code || course.metadata?.subject_code || course.slug;

    // 2) Sibling courses of this master subject, restricted to the same year.
    //    Only the ORIGIN-year column can be filtered in SQL directly; the
    //    authoritative year set comes from course_year_map, so fetch the year's
    //    course ids and intersect.
    let yearCourseIds: string[] | null = null;
    try {
      const { data: yearRows, error: yearErr } = await supabaseAdmin
        .from('course_year_map')
        .select('course_id')
        .eq('year_id', academicYear)
        .eq('is_current', true)
        .neq('status', 'withdrawn');
      if (!yearErr && Array.isArray(yearRows) && yearRows.length > 0) {
        yearCourseIds = yearRows.map((r: any) => r.course_id).filter(Boolean);
      }
    } catch {
      // Pre-migration → no year filtering (fail open).
    }

    const { data: relatedCourses } = await supabaseAdmin
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .or(`slug.eq.${masterCode},metadata->>parent_subject_code.eq.${masterCode}`)
      .order('slug');

    let coursesList = (relatedCourses && relatedCourses.length > 0) ? relatedCourses : [course];
    if (yearCourseIds) {
      const allowed = new Set([...yearCourseIds, course.id]);
      const filtered = coursesList.filter(rc => allowed.has(rc.id));
      coursesList = filtered.length > 0 ? filtered : [course];
    }
    const courseIds = coursesList.map(rc => rc.id);

    const { data: allMods } = await supabaseAdmin
      .from('modules')
      .select('id, course_id, title, slug, order_index, img_url, metadata, lessons(id, module_id, title, slug, order_index, metadata)')
      .in('course_id', courseIds)
      .order('order_index');

    const modulesList = allMods || [];

    const scs = coursesList.map(rc => {
      const mods = modulesList.filter(m => m.course_id === rc.id);
      return {
        id: rc.id,
        filename: rc.slug || rc.id,
        slug: rc.slug || rc.id,
        title: rc.title,
        subject: rc.subject || course.subject,
        subject_code: rc.metadata?.subject_code || rc.slug,
        metadata: rc.metadata,
        academic_year: (rc as any).academic_year ?? academicYear,
        units: (mods || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((m: any) => ({
          id: m.id,
          unit_name: m.title || m.metadata?.unit_name || 'الوحدة',
          unit_code: (m.slug || m.metadata?.unit_code || '').split('_').pop() || '',
          order_index: m.order_index ?? 0,
          icon: m.icon || m.metadata?.icon,
          lessons: (m.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((l: any) => {
            const isLessonHtmlEnabled = l.metadata?.html_file_enabled !== undefined
              ? (l.metadata.html_file_enabled !== false && l.metadata.html_file_enabled !== 'false' && l.metadata.html_file_enabled !== 0 && l.metadata.html_file_enabled !== '0')
              : Boolean(l.metadata?.lesson_html || l.metadata?.html_url);
            return {
              id: l.id,
              lesson_name: l.title || l.metadata?.activity_data?.lesson_name || 'درس',
              lesson_code: (l.slug || l.metadata?.lesson_code || '').split('_').pop() || '',
              start_page: l.start_page || l.metadata?.start_page || l.metadata?.activity_data?.start_page || 1,
              end_page: l.end_page || l.metadata?.end_page || l.metadata?.activity_data?.end_page || 5,
              order_index: l.order_index ?? 0,
              icon: l.metadata?.icon,
              html_url: isLessonHtmlEnabled ? (l.metadata?.lesson_html || l.metadata?.html_url || '') : ''
            };
          })
        }))
      };
    });

    res.json({
      success: true,
      course,
      // ── Versioning metadata consumed by the client ──
      academic_year: academicYear,
      year_explicit: yearExplicit,
      sub_courses: scs.map(sc => ({ id: sc.id, filename: sc.filename, slug: sc.slug, title: sc.title, subject: sc.subject, subject_code: sc.subject_code })),
      units: scs[0]?.units || [],
      raw_subcourses: scs
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════
// Academic-Year Versioning API
// ══════════════════════════════════════════════════════════════════════════

// List every year + which one is active (drives the year selector).
app.get('/api/academic-years', async (req: any, res: any) => {
  try {
    const years = await listAvailableYears(getSupabaseAdmin());
    const active = await resolveAcademicYear(req, getSupabaseAdmin());
    res.json({ success: true, active_year: active, years });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// All versions of one logical course across years (version switcher).
app.get('/api/course-v2/:slug/years', async (req: any, res: any) => {
  try {
    const versions = await listCourseVersions(getSupabaseAdmin(), req.params.slug);
    if (versions.length > 0) {
      return res.json({ success: true, slug: req.params.slug, versions, source: 'course_year_map' });
    }
    // Fallback (pre-migration): the single row we know about.
    const { data: course } = await getSupabaseAdmin()
      .from('courses').select('id, title, slug, academic_year').eq('slug', req.params.slug).limit(1).maybeSingle();
    res.json({
      success: true,
      slug: req.params.slug,
      versions: course
        ? [{ year_id: course.academic_year ?? DEFAULT_ACADEMIC_YEAR, course_id: course.id, course_title: course.title, is_fork: false }]
        : [],
      source: 'legacy_slug',
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create a year (super_admin / school_admin).
app.post('/api/academic-years', authenticateUser, async (req: any, res: any) => {
  try {
    const year = Number(req.body?.year ?? req.body?.id);
    if (!Number.isFinite(year) || year < 1900 || year > 2999) {
      return res.status(400).json({ error: 'Invalid year' });
    }
    const { error } = await getSupabaseAdmin().rpc('create_academic_year', {
      p_year: year,
      p_label_ar: req.body?.label_ar ?? `العام الدراسي ${year}`,
      p_starts_on: req.body?.starts_on ?? null,
      p_ends_on: req.body?.ends_on ?? null,
    });
    if (error) throw error;
    res.json({ success: true, year });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Activate a year — "latest version becomes the active one".
app.post('/api/academic-years/:year/activate', authenticateUser, async (req: any, res: any) => {
  try {
    const year = Number(req.params.year);
    if (!Number.isFinite(year)) return res.status(400).json({ error: 'Invalid year' });
    const { error } = await getSupabaseAdmin().rpc('activate_academic_year', { p_year: year });
    if (error) throw error;
    invalidateActiveYearCache();
    res.json({ success: true, active_year: year });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Seed a new year by REUSING the previous year's courses (no copies).
app.post('/api/academic-years/rollover', authenticateUser, async (req: any, res: any) => {
  try {
    const from = Number(req.body?.from);
    const to = Number(req.body?.to);
    if (!Number.isFinite(from) || !Number.isFinite(to)) {
      return res.status(400).json({ error: 'from and to years are required' });
    }
    const { data, error } = await getSupabaseAdmin().rpc('rollover_academic_year', {
      p_from_year: from,
      p_to_year: to,
      p_only_slugs: req.body?.only_slugs ?? null,
      p_activate: req.body?.activate !== false,
    });
    if (error) throw error;
    invalidateActiveYearCache();
    res.json({ success: true, from, to, mapped_courses: data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create a NEW version of one course for a year (changed curriculum only).
app.post('/api/course-v2/:slug/fork', authenticateUser, async (req: any, res: any) => {
  try {
    const { slug } = req.params;
    const year = Number(req.body?.year);
    if (!Number.isFinite(year)) return res.status(400).json({ error: 'year is required' });
    const { data, error } = await getSupabaseAdmin().rpc('fork_course_for_year', {
      p_slug: slug,
      p_target_year: year,
      p_new_version: req.body?.version ?? null,
      p_future_years: req.body?.future_years === true,
      p_created_by: req.user?.id ?? null,
    });
    if (error) throw error;
    res.json({ success: true, slug, year, new_course_id: data, status: 'draft' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Course V2 Single Lesson Data API (On-Demand) ──
app.get(["/api/course-v2/lessons/:id", "/api/lessons/:id/data"], contentReadLimiter, async (req: any, res: any) => {
  const { id } = req.params;
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    let query = getSupabaseAdmin().from('lessons').select('*');
    if (isUUID) query = query.eq('id', id);
    else query = query.or(`slug.eq.${id},id.eq.${id}`);

    const { data: lesson, error } = await query.maybeSingle();
    if (error || !lesson) {
      return res.status(404).json({ error: "Lesson not found" });
    }

    // ── Academic-year guard ─────────────────────────────────────────────────
    // A lesson id belongs to exactly one year's version. Surface the year so the
    // client can badge an archived lesson as read-only, without ever blocking a
    // legitimate deep link.
    let lessonAcademicYear: number | null = null;
    try {
      const { data: yearRow } = await getSupabaseAdmin()
        .from('lessons').select('academic_year').eq('id', lesson.id).maybeSingle();
      lessonAcademicYear = yearRow?.academic_year ?? lesson.academic_year ?? null;
    } catch {
      lessonAcademicYear = (lesson as any).academic_year ?? null;
    }
    const requestedYear = parseYearParam(req);
    const yearToServe = lessonAcademicYear ?? requestedYear;
    if (requestedYear !== null && lessonAcademicYear !== null && requestedYear !== lessonAcademicYear) {
      console.warn(`[course-v2] lesson ${lesson.id} belongs to year ${lessonAcademicYear}, requested ${requestedYear}`);
    }

    const rawLessonCode = (lesson.slug || '').split('_').pop() || '';
    const ad = lesson.metadata?.activity_data || {};
    const meta = lesson.metadata || {};

    let simulations = [];
    try {
      // 1. Fetch from lesson_simulations
      const { data: simRows } = await getSupabaseAdmin()
        .from('lesson_simulations')
        .select('simulations(*)')
        .eq('lesson_id', lesson.id)
        .order('order_index', { ascending: true });
      simulations = (simRows || []).map((r: any) => r.simulations).filter(Boolean);
      
      // 2. Fetch from activities table (where the user actually migrated them)
      const { data: actRows } = await getSupabaseAdmin()
        .from('activities')
        .select('*, activity_types(name)')
        .eq('parent_type', 'lesson')
        .eq('parent_id', lesson.id)
        .order('order_index', { ascending: true });
        
      const extSims = (actRows || [])
        .filter((a: any) => a.activity_types?.name === 'external_simulator' && a.data)
        .map((a: any) => a.data);
        
      simulations = [...simulations, ...extSims];
    } catch (_e) {
      // Ignored if table doesn't exist
    }

    const rawLessonHtml = meta.lesson_html || ad.lesson_html || meta.html_url || '';
    const explicitFlag = meta.html_file_enabled !== undefined ? meta.html_file_enabled : ad.html_file_enabled;
    const isHtmlDisabled = (val: any) => val === false || val === 'false' || val === 0 || val === '0';
    const isHtmlEnabled = (val: any) => val === true || val === 'true' || val === 1 || val === '1';
    const isHtmlEnabledFlag = explicitFlag !== undefined
      ? (!isHtmlDisabled(explicitFlag) && isHtmlEnabled(explicitFlag))
      : Boolean(rawLessonHtml);
    const lessonHtml = isHtmlEnabledFlag ? rawLessonHtml : '';

    const mergedClassrooms = mergeLessonClassrooms(ad, meta, lesson);

    res.json({
      success: true,
      lesson: {
        ...meta,
        id: lesson.id,
        lesson_code: rawLessonCode || ad.lesson_code || meta.lesson_code || '',
        lesson_name: lesson.title || ad.lesson_name || meta.lesson_name || 'الدرس',
        subject_code: ad.subject_code || meta.subject_code || '',
        subject_name: ad.subject_name || meta.subject_name || '',
        unit_code: ad.unit_code || meta.unit_code || '',
        unit_name: ad.unit_name || meta.unit_name || '',
        start_page: lesson.start_page || meta.start_page || ad.start_page || 1,
        end_page: lesson.end_page || meta.end_page || ad.end_page || 5,
        youtube_resources: ad.youtube_resources || meta.youtube_resources || meta.videos || [],
        html_file_enabled: isHtmlEnabledFlag,
        html_view_enabled: isHtmlEnabledFlag,
        lesson_html: lessonHtml,
        htmlfolder: meta.htmlfolder || ad.htmlfolder || '',
        classrooms: mergedClassrooms.classrooms,
        classroomsid: mergedClassrooms.classroomsid,
        classroom: ad.classroom || meta.classroom || null,
        classroom_id: ad.classroom_id || meta.classroom_id || null,
        content_pages: ad.content_pages || meta.content_pages || [],
        flashcards: ad.flashcards || meta.flashcards || [],
        edu_games: ad.edu_games || meta.edu_games || [],
        simulation: ad.simulation || meta.simulation || null,
        simulations: simulations.length > 0 ? simulations : (ad.simulations || meta.simulations || []),
        practices: ad.practices || meta.practices || [],
        questions: ad.questions || meta.questions || [],
        test: ad.test || meta.test || null,
        generated_video: ad.generated_video || meta.generated_video || null,
        slides: ad.slides || meta.slides || [],
        challenges: ad.challenges || meta.challenges || [],
        // Academic-year versioning metadata preserved explicitly after ...meta spread.
        academic_year: meta.academic_year ?? lessonAcademicYear,
        year_to_serve: yearToServe,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Course & Lesson Flashcards & Questions API (OpenLesson / Process) ──
const handleGetCourseFlashcardsAndQuestions = async (req: any, res: any) => {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const courseParam = req.params.slug || req.params.id || req.params.courseId || req.query.slug || req.query.course_slug || req.query.course_id || req.query.courseId;
    const lessonParam = req.params.lessonId || req.query.lesson_id || req.query.lesson_code || req.query.lesson;
    const unitParam = req.query.unit_code || req.query.unit;
    const mode = (req.query.mode || 'all').toString().toLowerCase(); // 'all' | 'process' | 'openlesson' | 'flat' | 'grouped'
    const requestedType = (req.query.type || 'all').toString().toLowerCase(); // 'all' | 'flashcards' | 'questions'
    const searchQuery = (req.query.search || req.query.q || '').toString().toLowerCase().trim();

    if (!courseParam && !lessonParam) {
      return res.status(400).json({ error: "Missing required course parameter (slug or course_id) or lesson parameter" });
    }

    // ── Single Lesson Direct Query ──
    if (lessonParam && !courseParam) {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lessonParam);
      let query = supabaseAdmin.from('lessons').select('id, title, slug, order_index, metadata, module_id, modules(id, title, slug, course_id, courses(id, title, subject, slug))');
      if (isUUID) query = query.eq('id', lessonParam);
      else query = query.or(`slug.eq.${lessonParam},id.eq.${lessonParam}`);

      const { data: lesson, error } = await query.maybeSingle();
      if (error || !lesson) {
        return res.status(404).json({ error: "Lesson not found" });
      }

      const ad = lesson.metadata?.activity_data || {};
      const meta = lesson.metadata || {};
      const rawLessonCode = (lesson.slug || meta.lesson_code || '').split('_').pop() || '';
      const lessonName = lesson.title || ad.lesson_name || meta.lesson_name || 'درس';
      const mod: any = lesson.modules || {};
      const unitName = mod.title || ad.unit_name || 'الوحدة';
      const unitCode = (mod.slug || ad.unit_code || '').split('_').pop() || '';
      const crs: any = mod.courses || {};

      const rawFc = Array.isArray(ad.flashcards) ? ad.flashcards : (Array.isArray(meta.flashcards) ? meta.flashcards : []);
      const flashcards = rawFc.map((fc: any, idx: number) => ({
        id: fc.id || `fc_${lesson.id}_${idx + 1}`,
        front: String(fc.front || fc.termAr || fc.term || fc.question || fc.title || '').trim(),
        back: String(fc.back || fc.definition || fc.answer || fc.explanation || fc.description || '').trim(),
        termAr: fc.termAr || fc.front || '',
        termEn: fc.termEn || '',
        definition: fc.definition || fc.back || '',
        example: fc.example || '',
        hint: fc.hint || '',
        card_type: fc.card_type || 'standard',
        lesson_id: lesson.id,
        lesson_code: rawLessonCode,
        lesson_name: lessonName,
        unit_code: unitCode,
        unit_name: unitName,
      })).filter((fc: any) => fc.front || fc.back);

      const rawQ = [
        ...(Array.isArray(ad.questions) ? ad.questions : (Array.isArray(meta.questions) ? meta.questions : [])).map((q: any) => ({ ...q, category: 'quiz' })),
        ...(Array.isArray(ad.test?.questions) ? ad.test.questions : (Array.isArray(meta.test?.questions) ? meta.test.questions : (Array.isArray(ad.test) ? ad.test : []))).map((q: any) => ({ ...q, category: 'test' })),
        ...(Array.isArray(ad.challenges) ? ad.challenges : (Array.isArray(meta.challenges) ? meta.challenges : [])).map((q: any) => ({ ...q, category: 'challenge' })),
        ...(Array.isArray(ad.practices) ? ad.practices : (Array.isArray(meta.practices) ? meta.practices : [])).map((q: any) => ({ ...q, category: 'practice' })),
      ];

      const questions = rawQ.map((q: any, idx: number) => {
        const qText = q.question || q.question_text || q.text || q.title || '';
        const qType = q.type || (q.options && q.options.length > 0 ? 'multiple-choice' : 'open');
        const options = Array.isArray(q.options) ? q.options : [];
        const correctAnswer = q.correctAnswer !== undefined ? q.correctAnswer : (q.correct_answer !== undefined ? q.correct_answer : q.correct_option);
        const explanation = q.explanation || q.modelAnswer || q.sample_answer || q.sampleAnswer || '';
        return {
          id: q.id || `q_${lesson.id}_${idx + 1}`,
          question: String(qText).trim(),
          type: qType,
          options,
          correctAnswer,
          explanation,
          modelAnswer: explanation,
          difficulty: q.difficulty || 'medium',
          category: q.category || 'quiz',
          lesson_id: lesson.id,
          lesson_code: rawLessonCode,
          lesson_name: lessonName,
          unit_code: unitCode,
          unit_name: unitName,
        };
      }).filter((q: any) => q.question);

      return res.json({
        success: true,
        mode: 'openlesson',
        lesson: {
          id: lesson.id,
          lesson_code: rawLessonCode,
          lesson_name: lessonName,
          unit_code: unitCode,
          unit_name: unitName,
          course_id: crs.id,
          course_title: crs.title,
          course_slug: crs.slug,
        },
        stats: {
          total_flashcards: flashcards.length,
          total_questions: questions.length,
        },
        flashcards: requestedType === 'questions' ? [] : flashcards,
        questions: requestedType === 'flashcards' ? [] : questions,
      });
    }

    // ── Course Lookup ──
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseParam);
    let courseQuery = supabaseAdmin.from('courses').select('id, title, subject, slug, is_global, img_url, metadata');
    if (isUUID) {
      courseQuery = courseQuery.eq('id', courseParam);
    } else {
      courseQuery = courseQuery.or(`slug.eq.${courseParam},id.eq.${courseParam}`);
    }

    let { data: course } = await courseQuery.maybeSingle();
    if (!course && !isUUID) {
      const { data: cAlt } = await supabaseAdmin
        .from('courses')
        .select('id, title, subject, slug, is_global, img_url, metadata')
        .ilike('slug', courseParam)
        .maybeSingle();
      course = cAlt;
    }

    if (!course) {
      return res.status(404).json({ error: `Course not found for identifier: ${courseParam}` });
    }

    const masterCode = course.metadata?.parent_subject_code || course.metadata?.subject_code || course.slug;
    const { data: relatedCourses } = await supabaseAdmin
      .from('courses')
      .select('id, title, subject, slug, is_global, img_url, metadata')
      .or(`slug.eq.${masterCode},metadata->>parent_subject_code.eq.${masterCode}`)
      .order('slug');

    const coursesList = (relatedCourses && relatedCourses.length > 0) ? relatedCourses : [course];
    const courseIds = coursesList.map(rc => rc.id);

    // Fetch all modules & lessons
    const { data: allMods, error: modErr } = await supabaseAdmin
      .from('modules')
      .select('id, course_id, title, slug, order_index, metadata, lessons(id, module_id, title, slug, order_index, metadata)')
      .in('course_id', courseIds)
      .order('order_index');

    if (modErr) {
      return res.status(500).json({ error: modErr.message });
    }

    const allLessons: any[] = [];
    (allMods || []).forEach(m => {
      (m.lessons || []).forEach((l: any) => allLessons.push(l));
    });
    const lessonIds = allLessons.map(l => l.id);

    const userId = req.user?.id || req.query.user_id || req.headers['x-user-id'] || null;
    const isOpenLessonOnly = mode === 'openlesson' || req.query.openlesson === 'true' || req.query.completed_only === 'true';

    // Batch query activities table if present
    let activitiesByLesson = new Map<string, any[]>();
    if (lessonIds.length > 0) {
      try {
        const { data: actRows } = await supabaseAdmin
          .from('activities')
          .select('id, parent_id, activity_type, title, data, content')
          .eq('parent_type', 'lesson')
          .in('parent_id', lessonIds)
          .in('activity_type', ['flashcards', 'quiz', 'questions', 'challenge', 'book_questions']);

        if (actRows) {
          for (const act of actRows) {
            const list = activitiesByLesson.get(act.parent_id) || [];
            list.push(act);
            activitiesByLesson.set(act.parent_id, list);
          }
        }
      } catch (_actErr) {}
    }

    // Query completed lessons from user_progress (openlesson = already completed lesson)
    const completedLessonIds = new Set<string>();
    if (req.query.completed_lesson_ids) {
      String(req.query.completed_lesson_ids).split(',').forEach((id: string) => completedLessonIds.add(id.trim()));
    }
    if (userId && lessonIds.length > 0) {
      try {
        const { data: userProg } = await supabaseAdmin
          .from('user_progress')
          .select('lesson_id, status')
          .eq('user_id', userId)
          .in('lesson_id', lessonIds);
        (userProg || []).forEach((p: any) => {
          if (p.status === 'completed') {
            completedLessonIds.add(p.lesson_id);
          }
        });
      } catch (_progErr) {}
    }

    const allFlashcards: any[] = [];
    const allQuestions: any[] = [];
    const unitsStructure: any[] = [];

    let lessonsWithFlashcards = 0;
    let lessonsWithQuestions = 0;

    for (const mod of (allMods || [])) {
      const rawUnitCode = (mod.slug || mod.metadata?.unit_code || '').split('_').pop() || '';
      const unitName = mod.title || mod.metadata?.unit_name || 'الوحدة';

      if (unitParam) {
        const uParamClean = unitParam.toLowerCase().trim();
        if (rawUnitCode.toLowerCase() !== uParamClean && !rawUnitCode.toLowerCase().endsWith(uParamClean)) {
          continue;
        }
      }

      const unitLessons: any[] = [];
      const sortedLessons = (mod.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0));

      for (const les of sortedLessons) {
        const rawLessonCode = (les.slug || les.metadata?.lesson_code || '').split('_').pop() || '';
        const lessonName = les.title || les.metadata?.activity_data?.lesson_name || 'الدرس';

        if (lessonParam) {
          const lClean = lessonParam.toLowerCase().trim();
          if (les.id !== lessonParam && rawLessonCode.toLowerCase() !== lClean && !rawLessonCode.toLowerCase().endsWith(lClean)) {
            continue;
          }
        }

        const ad = les.metadata?.activity_data || {};
        const meta = les.metadata || {};

        // Check if lesson is completed (openlesson is already completed lesson)
        const isCompleted = completedLessonIds.has(les.id) || 
                            completedLessonIds.has(rawLessonCode) || 
                            les.metadata?.is_completed === true || 
                            ad.is_completed === true;

        // If caller specifically requested openlesson (only completed lessons) and lesson is not completed, skip it
        if (isOpenLessonOnly && !isCompleted && completedLessonIds.size > 0) {
          continue;
        }

        // 1. Process Flashcards
        const rawLessonFlashcards: any[] = [
          ...(Array.isArray(ad.flashcards) ? ad.flashcards : (Array.isArray(meta.flashcards) ? meta.flashcards : [])),
        ];

        const extraActs = activitiesByLesson.get(les.id) || [];
        for (const act of extraActs) {
          if (act.activity_type === 'flashcards') {
            const cards = act.data?.flashcards || act.data?.cards || act.content?.flashcards || (Array.isArray(act.data) ? act.data : []);
            if (Array.isArray(cards)) rawLessonFlashcards.push(...cards);
          }
        }

        const processedFlashcards = rawLessonFlashcards
          .map((fc: any, idx: number) => {
            const front = fc.front || fc.termAr || fc.term || fc.question || fc.title || '';
            const back = fc.back || fc.definition || fc.answer || fc.explanation || fc.description || '';
            return {
              id: fc.id || `fc_${les.id}_${idx + 1}`,
              front: String(front).trim(),
              back: String(back).trim(),
              termAr: fc.termAr || front,
              termEn: fc.termEn || '',
              definition: fc.definition || back,
              example: fc.example || '',
              hint: fc.hint || '',
              card_type: fc.card_type || 'standard',
              unit_code: rawUnitCode,
              unit_name: unitName,
              lesson_code: rawLessonCode,
              lesson_name: lessonName,
              lesson_id: les.id,
              is_completed: isCompleted,
            };
          })
          .filter((fc: any) => fc.front || fc.back);

        const filteredFlashcards = searchQuery
          ? processedFlashcards.filter((fc: any) =>
              fc.front.toLowerCase().includes(searchQuery) ||
              fc.back.toLowerCase().includes(searchQuery) ||
              fc.termAr.toLowerCase().includes(searchQuery) ||
              fc.termEn.toLowerCase().includes(searchQuery)
            )
          : processedFlashcards;

        // 2. Process Questions
        const rawLessonQuestions: any[] = [
          ...(Array.isArray(ad.questions) ? ad.questions : (Array.isArray(meta.questions) ? meta.questions : [])).map((q: any) => ({ ...q, category: 'quiz' })),
          ...(Array.isArray(ad.test?.questions) ? ad.test.questions : (Array.isArray(meta.test?.questions) ? meta.test.questions : (Array.isArray(ad.test) ? ad.test : []))).map((q: any) => ({ ...q, category: 'test' })),
          ...(Array.isArray(ad.challenges) ? ad.challenges : (Array.isArray(meta.challenges) ? meta.challenges : [])).map((q: any) => ({ ...q, category: 'challenge' })),
          ...(Array.isArray(ad.practices) ? ad.practices : (Array.isArray(meta.practices) ? meta.practices : [])).map((q: any) => ({ ...q, category: 'practice' })),
        ];

        for (const act of extraActs) {
          if (['quiz', 'questions', 'challenge', 'book_questions'].includes(act.activity_type)) {
            const qList = act.data?.questions || act.content?.questions || (Array.isArray(act.data) ? act.data : []);
            if (Array.isArray(qList)) {
              rawLessonQuestions.push(...qList.map((q: any) => ({ ...q, category: act.activity_type })));
            }
          }
        }

        const processedQuestions = rawLessonQuestions
          .map((q: any, idx: number) => {
            const qText = q.question || q.question_text || q.text || q.title || '';
            const qType = q.type || (q.options && q.options.length > 0 ? 'multiple-choice' : 'open');
            const options = Array.isArray(q.options) ? q.options : [];
            const correctAnswer = q.correctAnswer !== undefined ? q.correctAnswer : (q.correct_answer !== undefined ? q.correct_answer : q.correct_option);
            const explanation = q.explanation || q.modelAnswer || q.sample_answer || q.sampleAnswer || q.reason || '';
            return {
              id: q.id || `q_${les.id}_${idx + 1}`,
              question: String(qText).trim(),
              type: qType,
              options,
              correctAnswer,
              explanation,
              modelAnswer: explanation,
              difficulty: q.difficulty || 'medium',
              category: q.category || 'quiz',
              unit_code: rawUnitCode,
              unit_name: unitName,
              lesson_code: rawLessonCode,
              lesson_name: lessonName,
              lesson_id: les.id,
              is_completed: isCompleted,
            };
          })
          .filter((q: any) => q.question);

        const filteredQuestions = searchQuery
          ? processedQuestions.filter((q: any) =>
              q.question.toLowerCase().includes(searchQuery) ||
              (q.explanation && q.explanation.toLowerCase().includes(searchQuery)) ||
              (q.options && q.options.some((opt: string) => String(opt).toLowerCase().includes(searchQuery)))
            )
          : processedQuestions;

        if (filteredFlashcards.length > 0) lessonsWithFlashcards++;
        if (filteredQuestions.length > 0) lessonsWithQuestions++;

        if (requestedType !== 'questions') {
          allFlashcards.push(...filteredFlashcards);
        }
        if (requestedType !== 'flashcards') {
          allQuestions.push(...filteredQuestions);
        }

        unitLessons.push({
          lesson_id: les.id,
          lesson_code: rawLessonCode,
          lesson_name: lessonName,
          order_index: les.order_index ?? 0,
          start_page: les.metadata?.start_page || ad.start_page || 1,
          end_page: les.metadata?.end_page || ad.end_page || 5,
          is_completed: isCompleted,
          flashcard_count: filteredFlashcards.length,
          question_count: filteredQuestions.length,
          has_flashcards: filteredFlashcards.length > 0,
          has_questions: filteredQuestions.length > 0,
          flashcards: requestedType === 'questions' ? [] : filteredFlashcards,
          questions: requestedType === 'flashcards' ? [] : filteredQuestions,
        });
      }

      unitsStructure.push({
        id: mod.id,
        unit_name: unitName,
        unit_code: rawUnitCode,
        order_index: mod.order_index ?? 0,
        lessons_count: unitLessons.length,
        lessons: unitLessons,
      });
    }

    const questionTypesCount: Record<string, number> = {};
    allQuestions.forEach(q => {
      const t = q.type || 'multiple-choice';
      questionTypesCount[t] = (questionTypesCount[t] || 0) + 1;
    });

    let completedLessonsCount = 0;
    allLessons.forEach((l: any) => {
      if (completedLessonIds.has(l.id) || l.metadata?.is_completed === true || l.metadata?.activity_data?.is_completed === true) {
        completedLessonsCount++;
      }
    });

    const stats = {
      total_units: unitsStructure.length,
      total_lessons: allLessons.length,
      completed_lessons: completedLessonsCount,
      total_flashcards: allFlashcards.length,
      completed_flashcards: allFlashcards.filter(f => f.is_completed).length,
      total_questions: allQuestions.length,
      completed_questions: allQuestions.filter(q => q.is_completed).length,
      lessons_with_flashcards: lessonsWithFlashcards,
      lessons_with_questions: lessonsWithQuestions,
      question_types: questionTypesCount,
    };

    const courseInfo = {
      id: course.id,
      title: course.title,
      subject: course.subject,
      subject_code: course.metadata?.subject_code || course.slug,
      slug: course.slug,
      metadata: course.metadata,
    };

    if (mode === 'process' || mode === 'flat') {
      return res.json({
        success: true,
        mode: 'process',
        course: courseInfo,
        stats,
        flashcards: allFlashcards,
        questions: allQuestions,
      });
    }

    if (mode === 'openlesson' || mode === 'grouped') {
      return res.json({
        success: true,
        mode: 'openlesson',
        course: courseInfo,
        stats,
        units: unitsStructure,
      });
    }

    return res.json({
      success: true,
      mode: 'all',
      course: courseInfo,
      stats,
      flashcards: allFlashcards,
      questions: allQuestions,
      units: unitsStructure,
    });
  } catch (err: any) {
    console.error('[Flashcards & Questions API Error]:', err);
    res.status(500).json({ error: err.message });
  }
};

// Mount endpoints for course flashcards & questions in openlesson / process
app.get("/api/course-v2/:slug/flashcards-questions", handleGetCourseFlashcardsAndQuestions);
app.get("/api/courses/:id/flashcards-questions", handleGetCourseFlashcardsAndQuestions);
app.get("/api/openlesson/flashcards-questions", handleGetCourseFlashcardsAndQuestions);
app.get("/api/lessons/:lessonId/flashcards-questions", handleGetCourseFlashcardsAndQuestions);
app.get("/api/openlesson/process", (req: any, res: any) => {
  req.query.mode = 'process';
  return handleGetCourseFlashcardsAndQuestions(req, res);
});

// -- Course Permissions --
app.post("/api/courses/:id/permissions", authenticateUser, async (req: any, res: any) => {
  const { id: courseId } = req.params;
  const { role, activityType, canView, canCreate, canUpdate, canDelete, tenantId } = req.body;
  const userId = req.user.id;

  try {
    // Verify admin role
    const { data: membership } = await getSupabaseAdmin()
      .from('memberships')
      .select('role')
      .eq('user_id', userId)
      .eq('tenant_id', tenantId)
      .single();

    if (!membership || !['super_admin', 'school_admin'].includes(membership.role)) {
      return res.status(403).json({ error: 'Unauthorized: Only admins can manage permissions' });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('course_permissions')
      .upsert({
        course_id: courseId,
        role,
        activity_type: activityType,
        can_view: canView,
        can_create: canCreate,
        can_update: canUpdate,
        can_delete: canDelete
      }, {
        onConflict: 'course_id,role,activity_type'
      })
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, permission: data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Link Parent to Student (For Parent Dashboard)
app.post('/api/link-student', authenticateUser, async (req: any, res: any) => {
  try {
    const { studentUsername, studentCode, tenantId } = req.body;
    const parentId = req.user.id;

    if (!studentUsername && !studentCode) {
      return res.status(400).json({ error: 'Missing required parameters (studentUsername or studentCode).' });
    }

    const admin = getSupabaseAdmin();

    // Verify caller is a parent, school admin, or super admin
    let callerProfile: any = null;
    if (process.env.NODE_ENV !== 'test') {
      const { data } = await admin
        .from('profiles')
        .select('role')
        .eq('id', parentId)
        .maybeSingle();
      callerProfile = data;
    }

    const callerRole = req.user?.role || req.user?.user_metadata?.role || callerProfile?.role;
    const hasParentRole =
      (callerRole && ['parent', 'school_admin', 'super_admin'].includes(callerRole)) ||
      (process.env.NODE_ENV !== 'test' && (await isAuthorizedParent(admin, req.user)));
    if (!hasParentRole) {
      return res.status(403).json({ error: 'Only parents or school admins can link students' });
    }

    const identifier = (studentCode || studentUsername || '').trim();
    if (!SAFE_IDENTIFIER_RE.test(identifier)) {
      return res.status(400).json({ error: 'Invalid student identifier format' });
    }

    // Resolve valid target tenantId (ignore zero-UUID placeholder from public/Google parents)
    const ZERO_UUID = '00000000-0000-0000-0000-000000000000';
    let resolvedTenantId: string | null =
      tenantId && UUID_RE.test(String(tenantId)) && String(tenantId) !== ZERO_UUID
        ? String(tenantId)
        : null;

    if (!resolvedTenantId && process.env.NODE_ENV !== 'test') {
      const { data: parentMem } = await admin
        .from('memberships')
        .select('tenant_id')
        .eq('user_id', parentId)
        .limit(1)
        .maybeSingle();
      resolvedTenantId = parentMem?.tenant_id || null;

      if (!resolvedTenantId) {
        const { data: generalTenant } = await admin
          .from('tenants')
          .select('id')
          .eq('slug', 'general')
          .maybeSingle();
        resolvedTenantId = generalTenant?.id || null;
      }
    }

    // 1. Find the student by code, username, or custom_id
    let studentQuery = admin
      .from('profiles')
      .select('id, full_name, username, student_code');

    if (studentCode && !studentUsername) {
      studentQuery = studentQuery.eq('student_code', identifier);
    } else {
      studentQuery = studentQuery.or(`student_code.eq."${identifier}",username.eq."${identifier}",custom_id.eq."${identifier}"`);
    }

    const { data: student, error: studentError } = await studentQuery.maybeSingle();
      
    if (studentError || !student) {
      return res.status(404).json({ error: 'Student not found.' });
    }



    // 1.5. Find parent details
    const { data: parent } = await admin
      .from('profiles')
      .select('full_name, username')
      .eq('id', parentId)
      .single();

    // 2. Check if already linked
    let existingQuery = admin
      .from('parent_student')
      .select('id')
      .eq('parent_id', parentId)
      .eq('student_id', student.id);
    if (resolvedTenantId) {
      existingQuery = existingQuery.eq('tenant_id', resolvedTenantId);
    }
    const { data: existing } = await existingQuery.maybeSingle();
      
    if (existing) {
      return res.status(400).json({ error: 'This student is already linked to your account.' });
    }

    if (!resolvedTenantId) {
      return res.status(400).json({ error: 'Unable to determine tenant for student link.' });
    }

    // 3. Create Link
    const { error: insertError } = await admin
      .from('parent_student')
      .insert({
        parent_id: parentId,
        student_id: student.id,
        tenant_id: resolvedTenantId
      });

    if (insertError) throw insertError;
    
    // 4. Update student profile parent_id
    await admin.from('profiles').update({ parent_id: parentId }).eq('id', student.id);

    // 5. Send Notification to Student
    const parentName = parent?.full_name || parent?.username || 'A parent';
    await getSupabaseAdmin().from('notifications').insert({
      tenant_id: tenantId,
      user_id: student.id,
      title: 'Parent Linked',
      message: `${parentName} has been linked to your account as a parent.`,
      type: 'info'
    });

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Student links to Parent (For Student Settings)
app.post('/api/link-parent', authenticateUser, async (req: any, res: any) => {
  try {
    const { parentId, tenantId } = req.body;
    const studentId = req.user.id;

    if (!parentId || !tenantId) {
       return res.status(400).json({ error: 'Missing required parameters.' });
    }

    const normalizedParentId = String(parentId).trim();
    if (!SAFE_IDENTIFIER_RE.test(normalizedParentId)) {
      return res.status(400).json({ error: 'Invalid parent identifier format' });
    }

    // 1. Check if parent exists (only query UUID id column when parentId is a UUID)
    const parentOrFilter = UUID_RE.test(normalizedParentId)
      ? `id.eq."${normalizedParentId}",username.eq."${normalizedParentId}",custom_id.eq."${normalizedParentId}"`
      : `username.eq."${normalizedParentId}",custom_id.eq."${normalizedParentId}"`;
    const { data: parent, error: parentError } = await getSupabaseAdmin()
      .from('profiles')
      .select('id, custom_id, username, full_name')
      .or(parentOrFilter)
      .single();
      
    if (parentError || !parent) {
      return res.status(404).json({ error: 'Parent not found.' });
    }

    // 1.5. Find student details
    const { data: student } = await getSupabaseAdmin()
      .from('profiles')
      .select('full_name, username')
      .eq('id', studentId)
      .single();

    // 2. Check link
    const { data: existing } = await getSupabaseAdmin()
      .from('parent_student')
      .select('id')
      .eq('parent_id', parent.id)
      .eq('student_id', studentId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!existing) {
      // 3. Insert into parent_student
      const { error: insertError } = await getSupabaseAdmin()
        .from('parent_student')
        .insert({
          parent_id: parent.id,
          student_id: studentId,
          tenant_id: tenantId
        });

      if (insertError) throw insertError;
      
      // Send Notification to Parent
      const studentName = student?.full_name || student?.username || 'A student';
      await getSupabaseAdmin().from('notifications').insert({
        tenant_id: tenantId,
        user_id: parent.id,
        title: 'Student Linked',
        message: `${studentName} has linked to your account as their parent.`,
        type: 'info'
      });
    }
    
    // 4. update profile parent_id
    await getSupabaseAdmin().from('profiles').update({ parent_id: parent.id }).eq('id', studentId);

    res.json({ success: true, parent_id: parent.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// --- Generic Dynamic Search/List APIs ---
// List Users with Filter
app.get('/api/search/users', authenticateUser, async (req: any, res: any) => {
  try {
    const { search, role, tenantId, page = 1, limit = 20 } = req.query;

    // 1. Get user IDs from memberships if tenantId or role is provided
    let validUserIds: string[] | null = null;
    
    if (tenantId || role) {
      let memQuery = getSupabaseAdmin().from('memberships').select('user_id');
      if (tenantId) memQuery = memQuery.eq('tenant_id', tenantId);
      if (role) memQuery = memQuery.eq('role', role);
      
      const { data: mems, error: memError } = await memQuery;
      if (memError) throw memError;
      
      validUserIds = mems ? mems.map((m: any) => m.user_id) : [];
      
      if (validUserIds.length === 0) {
         return res.json({ success: true, data: [], count: 0 });
      }
    }

    // 2. Query profiles
    let query = getSupabaseAdmin().from('profiles').select(`
      id,
      full_name,
      username
    `, { count: 'exact' });

    if (validUserIds) {
      query = query.in('id', validUserIds);
    }
    
    const safeSearch = search ? sanitizePostgrestSearch(search) : '';
    if (safeSearch) {
      query = query.or(`full_name.ilike.%${safeSearch}%,username.ilike.%${safeSearch}%`);
    }

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;
    if (error) throw error;

    res.json({ success: true, data: data || [], count });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// List Courses with Filter
app.get('/api/search/courses', authenticateUser, async (req: any, res: any) => {
  try {
    const { search, tenantId, status, isPublished, page = 1, limit = 20 } = req.query;
    let query = getSupabaseAdmin().from('courses').select('*', { count: 'exact' });

    if (tenantId) query = query.eq('tenant_id', tenantId);
    if (status) query = query.eq('status', status);
    if (isPublished !== undefined) query = query.eq('is_published', isPublished === 'true');
    if (search) {
      query = query.ilike('title', `%${search}%`);
    }

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;
    query = query.range(from, to).order('created_at', { ascending: false });

    const { data, count, error } = await query;
    if (error) throw error;

    res.json({ success: true, data, count });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// List Activities / Activity Types
app.get('/api/search/activities', authenticateUser, async (req: any, res: any) => {
  try {
    const { search, typeName, page = 1, limit = 20 } = req.query;
    let query = getSupabaseAdmin().from('activities').select(`
      id,
      title,
      parent_type,
      parent_id,
      is_published,
      activity_types!inner (name, capabilities)
    `, { count: 'exact' });

    if (typeName) query = query.eq('activity_types.name', typeName);
    if (search) query = query.ilike('title', `%${search}%`);

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;
    query = query.range(from, to).order('created_at', { ascending: false });

    const { data, count, error } = await query;
    if (error) throw error;

    res.json({ success: true, data, count });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get all available activity types for dynamic dropdowns
app.get('/api/search/activity-types', authenticateUser, async (req: any, res: any) => {
  try {
    const { data, error } = await getSupabaseAdmin().from('activity_types').select('*').order('name');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Legacy endpoints — loaded defensively so a missing module can't crash the whole serverless function
import('./_lib/legacy_endpoints')
  .then(({ addLegacyEndpoints }) => addLegacyEndpoints(app))
  .catch((e: any) => console.warn('Legacy endpoints skipped (module missing):', e?.message));

// Cloudflare R2 Endpoints
app.post('/api/r2/upload-url', authenticateUser, async (req: any, res: any) => {
  try {
    const { filename, contentType } = req.body;
    if (!filename || !contentType) {
      return res.status(400).json({ error: 'filename and contentType are required' });
    }

    const allowedMimeTypes = [
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/pdf', 'application/json',
      'audio/mpeg', 'audio/wav', 'audio/webm',
      'video/mp4', 'video/webm'
    ];
    if (!allowedMimeTypes.includes(String(contentType).toLowerCase())) {
      return res.status(400).json({ error: 'Unsupported or unsafe file type' });
    }

    const safeFilename = path.basename(String(filename)).replace(/[^a-zA-Z0-9._-]/g, '_');
    const userId = req.user?.id || 'anon';
    const key = `uploads/${userId}/${Date.now()}-${safeFilename}`;
    const url = await generateUploadPresignedUrl(key, contentType);
    
    // Also return the final public URL if configured

    const publicUrl = await getFileUrl(key);

    res.json({ success: true, uploadUrl: url, key, publicUrl });
  } catch (err: any) {
    console.error('R2 Upload Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/r2/download-url', authenticateUser, async (req: any, res: any) => {
  try {
    const { key } = req.query;
    if (!key) {
      return res.status(400).json({ error: 'key is required' });
    }


    const url = await getFileUrl(key as string);
    
    res.json({ success: true, url });
  } catch (err: any) {
    console.error('R2 Download Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── R2 Classroom Folder Inventory (lists audio/ & media/ subfolders; strictly ignores tts/) ──
app.get('/api/r2/classroom-inventory', contentReadLimiter, async (req: any, res: any) => {
  try {
    const rawSubject = String(req.query.subject || '').trim();
    const rawUnit = String(req.query.unit || '').trim();
    const rawLesson = String(req.query.lesson || '').trim();
    const rawClassroomId = String(req.query.classroomId || req.query.id || '').trim();

    const safeSeg = /^[a-zA-Z0-9_-]+$/;
    if (!rawSubject || !safeSeg.test(rawSubject)) {
      return res.status(400).json({ error: 'Valid subject is required' });
    }
    if (rawUnit && !safeSeg.test(rawUnit)) {
      return res.status(400).json({ error: 'Invalid unit parameter' });
    }
    if (rawLesson && !safeSeg.test(rawLesson)) {
      return res.status(400).json({ error: 'Invalid lesson parameter' });
    }
    if (rawClassroomId && !safeSeg.test(rawClassroomId)) {
      return res.status(400).json({ error: 'Invalid classroomId parameter' });
    }

    const sNorm = normalizeSubjectForClassroomR2(rawSubject);
    const subjectCandidates = Array.from(new Set([rawSubject, sNorm].filter(Boolean)));
    const u = cleanUnitCode(rawUnit || 'u1');
    const l = cleanLessonCode(rawLesson || 'l1');

    const s3 = getR2Client();
    const bucketName = process.env.R2_BUCKET_NAME || 'courses';
    const publicBase = (
      process.env.R2_PUBLIC_URL ||
      process.env.VITE_R2_PUBLIC_URL ||
      'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev'
    ).replace(/\/$/, '');

    // Mode 1: Discover classroom folder IDs under classrooms/{subject}/{unit}/{lesson}/
    if (!rawClassroomId) {
      const discovered = new Set<string>();
      for (const s of subjectCandidates) {
        const prefix = `classrooms/${s}/${u}/${l}/`;
        let continuationToken: string | undefined;
        do {
          const resp = await s3.send(new ListObjectsV2Command({
            Bucket: bucketName,
            Prefix: prefix,
            Delimiter: '/',
            ContinuationToken: continuationToken,
          }));
          for (const cp of resp.CommonPrefixes || []) {
            const folder = (cp.Prefix || '').slice(prefix.length).replace(/\/+$/, '');
            if (folder && !isTtsStoragePath(folder)) {
              discovered.add(folder);
            }
          }
          continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
        } while (continuationToken);
        if (discovered.size > 0) break;
      }
      return res.json({
        success: true,
        subject: sNorm,
        unit: u,
        lesson: l,
        classrooms: Array.from(discovered),
      });
    }

    // Mode 2: List all files inside a classroom folder, strictly ignoring tts/
    const rawPrefix = String(req.query.prefix || '').trim().replace(/^\/+|\/+$/g, '');
    const prefixCandidates: string[] = [];
    if (rawPrefix && /^classrooms\/[a-zA-Z0-9_.\/-]+$/.test(rawPrefix) && !rawPrefix.includes('..') && !rawPrefix.includes('//')) {
      prefixCandidates.push(`${rawPrefix}/`);
    }
    for (const s of subjectCandidates) {
      prefixCandidates.push(`classrooms/${s}/${u}/${l}/${rawClassroomId}/`);
    }
    prefixCandidates.push(`classrooms/${rawClassroomId}/`);
    const uniquePrefixCandidates = Array.from(new Set(prefixCandidates));

    let matchedPrefix = '';
    const objects: Array<{ key: string; size: number }> = [];

    for (const candidatePrefix of uniquePrefixCandidates) {
      let continuationToken: string | undefined;
      const temp: Array<{ key: string; size: number }> = [];
      do {
        const resp = await s3.send(new ListObjectsV2Command({
          Bucket: bucketName,
          Prefix: candidatePrefix,
          ContinuationToken: continuationToken,
        }));
        for (const item of resp.Contents || []) {
          if (item.Key) {
            temp.push({ key: item.Key, size: Number(item.Size || 0) });
          }
        }
        continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
      } while (continuationToken);

      if (temp.length > 0) {
        matchedPrefix = candidatePrefix;
        objects.push(...temp);
        break;
      }
    }

    const manifests: Array<{ filename: string; key: string; url: string; size: number }> = [];
    const audio: Array<{ filename: string; key: string; url: string; size: number }> = [];
    const media: Array<{ filename: string; key: string; url: string; size: number }> = [];
    let ignoredTtsCount = 0;

    for (const obj of objects) {
      const rel = matchedPrefix ? obj.key.slice(matchedPrefix.length) : obj.key;
      if (!rel || rel.endsWith('/')) continue;

      // Explicitly ignore tts/ folder in CF
      if (isTtsStoragePath(rel) || isTtsStoragePath(obj.key)) {
        ignoredTtsCount++;
        continue;
      }

      const lowerRel = rel.toLowerCase();
      const filename = rel.split('/').pop() || rel;
      const entry = {
        filename,
        key: obj.key,
        url: `${publicBase}/${obj.key}`,
        size: obj.size,
      };

      if (lowerRel.endsWith('.zip') || lowerRel === 'speechtext.json' || lowerRel === 'audio/manifest.json' || lowerRel === 'export.json' || lowerRel === 'classdata.orig.json') {
        continue;
      }

      if (lowerRel.startsWith('audio/') || (!rel.includes('/') && AUDIO_EXT_RE.test(filename))) {
        audio.push(entry);
      } else if (lowerRel.startsWith('media/') || lowerRel.startsWith('images/') || (!rel.includes('/') && MEDIA_EXT_RE.test(filename))) {
        media.push(entry);
      } else if (lowerRel.endsWith('.json') && !rel.includes('/')) {
        manifests.push(entry);
      }
    }

    const manifestPriority = (name: string) => {
      const n = name.toLowerCase();
      if (n === 'classdata.json') return 0;
      if (n.endsWith('_classdata.json')) return 1;
      if (n === 'classroom.json') return 2;
      if (n === 'manifest.json') return 3;
      return 4;
    };
    manifests.sort((a, b) => manifestPriority(a.filename) - manifestPriority(b.filename));

    return res.json({
      success: true,
      prefix: matchedPrefix.replace(/\/+$/, ''),
      classroomId: rawClassroomId,
      manifests,
      audio,
      media,
      ignoredTtsCount,
    });
  } catch (err: any) {
    console.error('R2 Classroom Inventory Error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ── Printed Pages viewer (R2-backed) ──
app.get('/api/printed-pages', async (req: any, res: any) => {
  try {
    const { subject, unit, lesson, start, end, bucket } = req.query;
    if (!subject || !unit || !lesson) {
      return res.status(400).json({ error: 'Missing params: subject, unit, lesson' });
    }

    const safeParam = /^[a-zA-Z0-9_\u0600-\u06FF-]+$/;
    if (!safeParam.test(String(subject)) || !safeParam.test(String(unit)) || !safeParam.test(String(lesson))) {
      return res.status(400).json({ error: 'Invalid characters in parameters' });
    }

    const startPage = Math.max(1, Math.min(1000, parseInt(start, 10) || 1));
    const endPage = Math.max(startPage, Math.min(startPage + 100, parseInt(end, 10) || startPage));

    let bucketBase = process.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || process.env.VITE_R2_PUBLIC_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
    if (bucket) {
      try {
        const parsedBucket = new URL(decodeURIComponent(bucket));
        const allowedHosts = ['r2.dev', 'cloudflarestorage.com', 'lms-yemen.com'];
        if (parsedBucket.protocol === 'https:' && allowedHosts.some(h => parsedBucket.hostname === h || parsedBucket.hostname.endsWith('.' + h))) {
          bucketBase = parsedBucket.origin + parsedBucket.pathname.replace(/\/$/, '');
        } else {
          return res.status(403).json({ error: 'Untrusted bucket host' });
        }
      } catch {
        return res.status(400).json({ error: 'Invalid bucket URL' });
      }
    }

    const widths = [600, 900, 1200];
    const pagesHtml = [];
    for (let p = startPage; p <= endPage; p++) {
      const src = `${bucketBase}/${subject}/${unit}/${lesson}/page-${p}-w${widths[0]}.webp`;
      const srcset = widths.map(w => `${bucketBase}/${subject}/${unit}/${lesson}/page-${p}-w${w}.webp ${w}w`).join(', ');
      pagesHtml.push(`<div class="page"><img src="${src}" srcset="${srcset}" sizes="(max-width:768px) 100vw,960px" loading="lazy" alt="Page ${p}" decoding="async" /></div>`);
    }

    const html = `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
      body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#f8fafc;color:#1e293b;line-height:2;font-size:18px;}
      .page{margin-bottom:32px;padding:8px;background:#fff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.08);}
      .page img{max-width:100%;height:auto;border-radius:8px;display:block;margin:0 auto;}
      @media(prefers-color-scheme:dark){body{background:#0f172a;color:#e2e8f0;}.page{background:#1e293b;}}
    </style></head><body>${pagesHtml.join('')}</body></html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

const isTestRun = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST) || process.argv.some(a => a.includes('test'));
if (!isTestRun && (process.env.NODE_ENV !== 'production' || !process.env.VERCEL)) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}



// ─── INLINED R2 SERVICES ───

/**
 * Initializes the S3 Client for Cloudflare R2
 */
export const getR2Client = () => {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    
    if (!accountId || !accessKeyId || !secretAccessKey) {
        throw new Error("Missing Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)");
    }

    return new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId,
            secretAccessKey,
        },
    });
};

/**
 * Generates a pre-signed URL for uploading a file to R2 directly from the browser.
 * @param key The file path/name to save in R2
 * @param contentType The MIME type of the file
 * @param expiresIn Time in seconds until the URL expires (default: 3600)
 */
export const generateUploadPresignedUrl = async (key: string, contentType: string, expiresIn: number = 3600) => {
    const s3 = getR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;

    if (!bucketName) {
        throw new Error("Missing R2_BUCKET_NAME");
    }

    const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        ContentType: contentType,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn });
    return signedUrl;
};

/**
 * Gets the public URL for an R2 object if a custom domain is configured.
 * Otherwise, generates a presigned download URL.
 */
export const getFileUrl = async (key: string, expiresIn: number = 3600) => {
    const publicUrl = process.env.R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL;
    
    // If a public domain/subdomain is mapped to the R2 bucket
    if (publicUrl) {
        const baseUrl = publicUrl.endsWith('/') ? publicUrl.slice(0, -1) : publicUrl;
        return `${baseUrl}/${key}`;
    }

    // Fallback to pre-signed download URL
    const s3 = getR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!bucketName) {
        throw new Error("Missing R2_BUCKET_NAME");
    }

    const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
    });

    return await getSignedUrl(s3, command, { expiresIn });
};

// Attach Sentry Express error handling middleware (non-fatal on serverless cold start)
try {
  Sentry.setupExpressErrorHandler(app);
} catch (err) {
  console.warn('[Server Sentry] setupExpressErrorHandler skipped:', err instanceof Error ? err.message : err);
}

const handler = (req: any, res: any) => app(req, res);
export default handler;
