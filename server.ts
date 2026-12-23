import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { registerStudyPartyRoutes } from './src/features/study-party/server/router';
import { registerSocialHubRoutes } from './src/features/social-hub/server/router';
import { registerSubscriptionAndParentRoutes } from './api/_lib/subscriptions_and_parent_router';
import { registerSchoolAdminRoutes } from './api/_lib/school_admin_router';
import { createRequireSuperAdmin, registerSuperAdminRoutes } from './api/_lib/super_admin_router';
import { registerMoeSupervisionRoutes } from './api/_lib/moe_supervision_router';
import { registerContentProtectionRoutes } from './api/_lib/content_protection_router';
import { registerDeepTutorRoutes } from './api/_lib/deeptutor_router';
import { registerAiRoutes } from './api/_lib/ai/ai_router';
import { createFeatureGate, registerFeatureControllerRoutes } from './api/_lib/feature_controller_router';
import { registerFeatureConfigSyncRoutes } from './api/_lib/feature_config_sync';
import { registerStudentTrackingRoutes, resolveSessionUuid } from './api/_lib/student_tracking_router';
import { registerOfflineSyncRoutes } from './api/_lib/offline_sync_router';
import { registerTelemetryRoutes } from './api/_lib/telemetry_router';
import { registerYemenPrivacyAndConfigRoutes } from './api/_lib/yemen_privacy_router';
import { initServerSentry } from './api/_lib/sentry';
import { registerSentryTunnelRoutes } from './api/_lib/sentry_tunnel_router';
import { registerApiErrorHandlers, registerProcessErrorHandlers } from './api/_lib/error_middleware';
import { createParentStudentAccount, isAuthorizedParentUser, normalizeLoginIdentifier, signInWithIdentifier } from './api/_lib/student_auth_helper';
import { SLIM_STRUCTURE_MODULES_SELECT, mapStructureLesson } from './src/lib/courseStructureMapper';
import { createRateLimiter } from './src/services/contentProtection';
import {
  resolveAcademicYear,
  resolveYearContext,
  parseYearParam,
  resolveCourseForYear,
  listAvailableYears,
  listCourseVersions,
  invalidateActiveYearCache,
  DEFAULT_ACADEMIC_YEAR,
} from './src/lib/academicYear';

dotenv.config();
initServerSentry();
registerProcessErrorHandlers();

// Course folder mapping — subject_code → actual folder name (from reference project)
const COURSE_FOLDERS: Record<string, string> = {
  adb10p1:"adab10",adb11p1:"adab11",adb12p1:"adab12p1",ar7p1:"ara7p1",ar7p2:"ar7p2",
  ar8p1:"ar8p1",ar8p2:"ara8p2",ar9p1:"ar9p1",ar9p2:"ar9p2",bio10p1:"bioearth10",bio11p1:"bioearth11",
  bio12p1:"bioearth12",chm10p1:"chem10",chm11p1:"chem11",chm12p1:"chem12",fkh10p1:"fiqh10",
  fkh12p1:"fiqh12p1",geo10p1:"geo10",geo7p1:"geo7",geo8p1:"geo8",geo9p1:"geo9p1",
  hdth10p1:"hadith10",hdth11p1:"hadith11",hdth12p1:"hadith12p1",hst7p1:"hist7p1",
  hst7p2:"hist7p2",hst8p1:"hist8p1",hst8p2:"hist8p2",hst9p1:"hist9p1",hst9p2:"hist9p2",
  iman10p1:"iman10p1",iman11p1:"iman11",iman12p1:"iman12p1",islm7p2:"islamic7p2",
  islm8p1:"islamic8p1",islm8p2:"islamic8p2",islm9p1:"islamic9p1",math10p1:"math10p1",
  math10p2:"math10p2",math11p1:"math11p1",math11p2:"math11p2",math12p1:"math12",
  math8p1:"math8p1",math8p2:"math8p2",math9p1:"math9p1",ne8p1:"ne8p1",ne9p1:"ne9p1",
  nhw10p1:"nahw10p1",nhw10p2:"nahw10p2",nhw11p1:"nahw11p1",nhw11p2:"nahw11p2",
  phy10p1:"phy10",phy11p1:"phy11",phy12p1:"phy12",qrn10p1:"quran10p1",qrn11p1:"quran11p1",
  qrn12p1:"quran12p1",qrn8p1:"quran8p1",qrn9p1:"quran9p1",rd10p1:"read10p1",
  rd10p2:"read10p2",rd11p1:"read11p1",rd11p2:"read11p2",sci7p2:"sci7p2",sci8p1:"sci8p1",
  sci8p2:"sci8p2",sci9p1:"sci9p1",sci9p2:"sci9p2",sra10p1:"sira10",sra11p1:"sira11",
  sra11p2:"sira11p2",sra12p1:"sira12p1",ysoc10p1:"soc10p1",
};

function resolveHtmlFolder(data: any): string {
  return data.htmlfolder || COURSE_FOLDERS[data.subject_code] || data.subject_code || '';
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

async function startServer() {
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const HOST = process.env.HOST || '0.0.0.0';

  // First-party Sentry tunnel must be registered before express.json() so binary/raw envelopes stay intact
  registerSentryTunnelRoutes(app);

  app.use(express.json());

  // Startup verification
  console.log('Environment Verification:');
  console.log('- Supabase URL:', process.env.VITE_SUPABASE_URL ? 'Loaded' : 'Missing');
  console.log('- Resend API Key:', process.env.RESEND_API_KEY ? `Loaded (ends with ...${process.env.RESEND_API_KEY.slice(-4)})` : 'Missing');
  console.log('- App URL:', process.env.APP_URL || `Not set (will use localhost:${PORT} callback)`);

  // Supabase Admin Client (using Service Role Key if available, otherwise Anon)
  let supabaseUrl = process.env.VITE_SUPABASE_URL;
  if (!supabaseUrl || !supabaseUrl.startsWith('http')) {
    supabaseUrl = 'https://okpruwomwojoshrbdewg.supabase.co';
  }
  
  let supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseServiceKey || supabaseServiceKey === 'undefined') {
    supabaseServiceKey = 'sb_publishable_2DaEOu1x78bzJPOkz-lGKA_DNXRfe6v'; // Fallback to anon key
  }
  
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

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

    const token = authHeader.split(' ')[1];
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) return res.status(401).json({ error: 'Invalid token' });

    req.user = user;
    next();
  };

  // Anti-scraping: blunt public content endpoints while remaining open to guests.
  // O(1) map lookup per request (~µs); ceiling is deliberately high to avoid
  // false positives behind shared/NAT egress IPs (common in Yemen). Real scraping
  // protection is enforced at the edge (private R2 + signed URLs + WAF).
  const contentReadLimiter = createRateLimiter({
    windowMs: 60_000,
    max: Number(process.env.CONTENT_RATE_LIMIT_MAX || 1000),
  });

  const authLoginLimiter = createRateLimiter({
    windowMs: 60_000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
  });

  const defaultAnonKeyForAuth =
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTExMDQsImV4cCI6MjA5MDcyNzEwNH0.x-UTV2Ex0Q6CdZGOE044tN0fJR0-dt2qEzCM4ONahg0';

  app.post('/api/auth/login', authLoginLimiter, async (req: any, res: any) => {
    const { identifier, password } = req.body || {};
    const cleanIdentifier = String(identifier || '').trim();
    const rawPassword = String(password || '');

    if (!cleanIdentifier || !rawPassword) {
      return res.status(400).json({ error: 'يرجى إدخال المعرف وكلمة المرور.' });
    }

    try {
      const result = await signInWithIdentifier({
        adminClient: supabaseAdmin,
        supabaseUrl,
        supabaseAnonKey: defaultAnonKeyForAuth,
        identifier: cleanIdentifier,
        password: rawPassword,
      });

      if (!result) {
        return res.status(401).json({ error: 'بيانات الدخول غير صحيحة، يرجى التحقق من المدخلات.' });
      }

      res.json({
        success: true,
        session: result.session,
        user: result.user,
        identifier: result.identifier,
      });
    } catch (err: any) {
      console.error('Error during unified login:', err);
      res.status(500).json({ error: 'تعذر تسجيل الدخول حالياً، يرجى المحاولة مجدداً.' });
    }
  });

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Feature & Subscription Routers
  const featureGate = createFeatureGate(() => supabaseAdmin);
  const requireSuperAdminMiddleware = createRequireSuperAdmin(() => supabaseAdmin);
  registerFeatureControllerRoutes(app, () => supabaseAdmin, authenticateUser, requireSuperAdminMiddleware, featureGate);
  registerFeatureConfigSyncRoutes(app, () => supabaseAdmin, authenticateUser, requireSuperAdminMiddleware, featureGate);
  registerSubscriptionAndParentRoutes(app, () => supabaseAdmin, authenticateUser, { onFeatureRedeemed: () => featureGate.invalidate() });
  registerStudyPartyRoutes(app, { featureMiddleware: featureGate.require('study-party') });
  registerSocialHubRoutes(app, { featureMiddleware: featureGate.require('social-hub') });
  registerSchoolAdminRoutes(app, () => supabaseAdmin, authenticateUser);
  registerSuperAdminRoutes(app, () => supabaseAdmin, authenticateUser);
  registerMoeSupervisionRoutes(app, () => supabaseAdmin, authenticateUser);
  registerContentProtectionRoutes(app, () => supabaseAdmin, authenticateUser);
  registerDeepTutorRoutes(app, () => supabaseAdmin, authenticateUser, { featureMiddleware: featureGate.require('deeptutor') });
  registerAiRoutes(app, () => supabaseAdmin, authenticateUser, { featureMiddleware: featureGate.require('deeptutor') });
  const requireTracking = featureGate.require('student-tracking');
  registerStudentTrackingRoutes(app, () => supabaseAdmin, authenticateUser, featureGate);
  registerOfflineSyncRoutes(app, () => supabaseAdmin, { featureGate });
  registerTelemetryRoutes(app, () => supabaseAdmin);
  registerYemenPrivacyAndConfigRoutes(app, () => supabaseAdmin, authenticateUser);

  // --- LMS Partner Integration Endpoints ---
  app.get('/api/lms/lessons', async (req, res) => {
    try {
      const lmsUrl = process.env.LMS_URL || 'http://localhost:3001';
      const apiKey = process.env.LMS_PARTNER_API_KEY;
      
      if (!apiKey) {
        return res.status(500).json({ error: 'LMS Partner API key is not configured.' });
      }

      const response = await fetch(`${lmsUrl}/api/partner/lessons`, {
        headers: { 'X-API-Key': apiKey }
      });
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      console.error('Error fetching LMS lessons:', err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/lms/embed-token', async (req: any, res: any) => {
    try {
      const { external_user_id, display_name, course_id, unit_id, lesson_id, quiz_id } = req.body;
      const lmsUrl = process.env.LMS_URL || 'https://lms-test-5g3r3lsip-halmontasers-projects.vercel.app';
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
      
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`LMS API returned ${response.status}: ${text.substring(0, 100)}...`);
      }
      
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      console.error('Error generating LMS embed token:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Feature plugins already registered above with FeatureGate middleware

  app.post('/api/engyup/embed-token', async (req: any, res: any) => {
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
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lesson_id);
        const { data: lmsLesson } = isUuid
          ? await supabaseAdmin.from('lessons').select('id, metadata').eq('id', lesson_id).maybeSingle()
          : await supabaseAdmin.from('lessons').select('id, metadata').or(`slug.eq.${lesson_id},id.eq.${lesson_id}`).maybeSingle();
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
  // ------------------------------------------

  app.get('/api/admin/system/users', authenticateUser, async (req: any, res: any) => {
    const userId = req.user.id;

    try {
      // Verify super_admin role in ANY tenant
      const { data: superAdminMembership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'super_admin');

      if (!superAdminMembership || superAdminMembership.length === 0) {
        return res.status(403).json({ error: 'Unauthorized: Super Admin access required' });
      }

      const { data: users, error } = await supabaseAdmin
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
      const { data: memberships, error: memError } = await supabaseAdmin
        .from('memberships')
        .select('*, tenants!inner(*)')
        .eq('user_id', userId)
        .eq('tenants.slug', 'general')
        .eq('role', 'super_admin');

      if (memError || !memberships || memberships.length === 0) {
        return res.status(403).json({ error: 'Unauthorized: Only General Super Admins can create schools' });
      }

      // Check if slug is already taken
      const { data: existingTenant } = await supabaseAdmin
        .from('tenants')
        .select('id')
        .eq('slug', cleanSlug)
        .single();
      
      if (existingTenant) {
        return res.status(400).json({ error: 'This school slug is already taken. Please choose another.' });
      }

      // 2. Create the school (tenant) - set as pending
      const { data: newTenant, error: createError } = await supabaseAdmin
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
      await supabaseAdmin.from('memberships').insert([{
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
        const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        const users = listData?.users || [];
        const existingAuthUser = users.find((u: any) => u.email === normalizedEmail);

        if (!existingAuthUser && !listError) {
          // Create user with temporary password
          temporaryPassword = Math.random().toString(36).slice(-8) + '!' + Math.floor(Math.random() * 100);
          const { data: newUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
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

        const { data: inviteData, error: inviteError } = await supabaseAdmin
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
      const { data: generalMembership } = await supabaseAdmin
        .from('memberships')
        .select('*, tenants!inner(*)')
        .eq('user_id', userId)
        .eq('tenants.slug', 'general')
        .eq('role', 'super_admin')
        .maybeSingle();

      const { data: tenantMembership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', schoolId)
        .in('role', ['super_admin', 'school_admin'])
        .maybeSingle();

      if (!generalMembership && !tenantMembership) {
        return res.status(403).json({ error: 'Unauthorized: Only Admins can manage this school' });
      }

      const { data, error } = await supabaseAdmin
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
      const { data: memberships } = await supabaseAdmin
        .from('memberships')
        .select('*, tenants!inner(*)')
        .eq('user_id', userId)
        .eq('tenants.slug', 'general')
        .eq('role', 'super_admin');

      if (!memberships || memberships.length === 0) {
        return res.status(403).json({ error: 'Unauthorized: Only General Super Admins can delete schools' });
      }

      // Check if it's the general tenant (protect from deletion)
      const { data: tenant } = await supabaseAdmin
        .from('tenants')
        .select('slug')
        .eq('id', schoolId)
        .single();
      
      if (tenant?.slug === 'general') {
        return res.status(400).json({ error: 'Cannot delete the general management tenant' });
      }

      const { error } = await supabaseAdmin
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
      const { data: membership, error: memError } = await supabaseAdmin
        .from('memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (memError || !membership || (membership.role !== 'super_admin' && membership.role !== 'school_admin')) {
        return res.status(403).json({ error: 'Unauthorized: Only admins can invite members' });
      }

      // 2. Create invitation
      const { data: invitation, error: inviteError } = await supabaseAdmin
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
      const { data: tenantContent } = await supabaseAdmin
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
      const { data: usersData } = await supabaseAdmin.auth.admin.listUsers();
      const existingUser = usersData?.users?.find((u: any) => u.email === email.toLowerCase());

      if (existingUser) {
        await supabaseAdmin.rpc('create_notification', {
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

  // Create Student Action (for Parents) — assigns official STU-... custom_id as main username
  app.post('/api/students', authenticateUser, async (req: any, res: any) => {
    try {
      const result = await createParentStudentAccount(supabaseAdmin, req.user, req.body);
      res.status(201).json(result);
    } catch (err: any) {
      const status = err?.statusCode || 500;
      if (status >= 500) {
        console.error('Error creating student:', err);
      }
      res.status(status).json({ error: err?.message || 'فشل إنشاء حساب الطالب' });
    }
  });

  // Parent Password Control — lets linked parents set/reset their student child's password
  app.post('/api/parent/reset-child-password', authenticateUser, async (req: any, res: any) => {
    const parentId = req.user.id;
    const { studentId, newPassword } = req.body;

    try {
      const { data: callerProfile } = await supabaseAdmin
        .from('profiles')
        .select('role')
        .eq('id', parentId)
        .maybeSingle();

      if (req.user?.role !== 'parent' && req.user?.user_metadata?.role !== 'parent' && callerProfile?.role !== 'parent') {
        return res.status(403).json({ error: 'Unauthorized: Only parents can update child passwords' });
      }

      if (!studentId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(studentId))) {
        return res.status(400).json({ error: 'معرف الطالب غير صالح' });
      }

      const cleanNewPassword = String(newPassword || '').trim();
      if (cleanNewPassword.length < 6) {
        return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف أو أرقام' });
      }

      const [{ data: linkRow }, { data: studentProfile, error: profileFetchErr }] = await Promise.all([
        supabaseAdmin
          .from('parent_student')
          .select('id, tenant_id')
          .eq('parent_id', parentId)
          .eq('student_id', studentId)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from('profiles')
          .select('id, role, parent_id, username, custom_id, full_name')
          .eq('id', studentId)
          .maybeSingle(),
      ]);

      if (profileFetchErr) throw profileFetchErr;
      if (!studentProfile && !linkRow) {
        return res.status(404).json({ error: 'حساب الطالب غير موجود' });
      }
      if (studentProfile?.role && studentProfile.role !== 'student') {
        return res.status(403).json({ error: 'Unauthorized: Cannot change passwords for non-student accounts' });
      }
      if (!linkRow && studentProfile?.parent_id !== parentId) {
        return res.status(403).json({ error: 'Unauthorized: This student is not linked to your parent account' });
      }

      const { error: updateAuthErr } = await supabaseAdmin.auth.admin.updateUserById(studentId, {
        password: cleanNewPassword,
      });
      if (updateAuthErr) throw updateAuthErr;

      res.json({
        success: true,
        studentId,
        accountCode: studentProfile?.custom_id || studentProfile?.username || '',
      });
    } catch (err: any) {
      console.error('Error resetting child password:', err);
      res.status(500).json({ error: err.message || 'فشل تحديث كلمة مرور الطالب' });
    }
  });

  // Delete Child Account (for Parents)
  const handleDeleteParentChildLocal = async (req: any, res: any) => {
    const parentId = req.user.id;
    const studentId = String(req.params?.studentId || req.body?.studentId || '').trim();

    try {
      const { data: callerProfile } = await supabaseAdmin
        .from('profiles')
        .select('role')
        .eq('id', parentId)
        .maybeSingle();

      if (req.user?.role !== 'parent' && req.user?.user_metadata?.role !== 'parent' && callerProfile?.role !== 'parent') {
        return res.status(403).json({ error: 'Unauthorized: Only parents can delete child accounts' });
      }

      if (!studentId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(studentId)) {
        return res.status(400).json({ error: 'معرف الطالب غير صالح' });
      }

      if (studentId === parentId) {
        return res.status(400).json({ error: 'لا يمكنك حذف حسابك الشخصي من هنا' });
      }

      const [{ data: linkRow }, { data: studentProfile, error: profileFetchErr }] = await Promise.all([
        supabaseAdmin
          .from('parent_student')
          .select('id')
          .eq('parent_id', parentId)
          .eq('student_id', studentId)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from('profiles')
          .select('id, role, parent_id')
          .eq('id', studentId)
          .maybeSingle(),
      ]);

      if (profileFetchErr) throw profileFetchErr;
      if (!studentProfile && !linkRow) {
        return res.status(404).json({ error: 'حساب الطالب غير موجود' });
      }
      if (studentProfile?.role && studentProfile.role !== 'student') {
        return res.status(403).json({ error: 'Unauthorized: Cannot delete non-student accounts' });
      }
      if (!linkRow && studentProfile?.parent_id !== parentId) {
        return res.status(403).json({ error: 'Unauthorized: This student is not linked to your parent account' });
      }

      await supabaseAdmin.from('parent_student').delete().eq('parent_id', parentId).eq('student_id', studentId);
      if (studentProfile?.parent_id && studentProfile.parent_id !== parentId) {
        return res.json({ success: true, studentId, deletedAccount: false, unlinkedOnly: true });
      }

      await supabaseAdmin.from('profiles').update({ parent_id: null }).eq('parent_id', studentId);
      await supabaseAdmin.from('parent_student').delete().eq('student_id', studentId);

      const { error: deleteAuthErr } = await supabaseAdmin.auth.admin.deleteUser(studentId);
      if (deleteAuthErr) {
        const msg = String(deleteAuthErr.message || '').toLowerCase();
        if (msg.includes('not found') || msg.includes('user_not_found')) {
          await supabaseAdmin.from('profiles').delete().eq('id', studentId);
        } else {
          throw deleteAuthErr;
        }
      }

      return res.json({ success: true, studentId, deletedAccount: true });
    } catch (err: any) {
      console.error('Error deleting child account:', err);
      return res.status(500).json({ error: err.message || 'فشل حذف حساب الطالب' });
    }
  };
  app.delete('/api/parent/children/:studentId', authenticateUser, handleDeleteParentChildLocal);
  app.post('/api/parent/delete-child', authenticateUser, handleDeleteParentChildLocal);

  // Enroll Action
  app.post('/api/enroll', authenticateUser, async (req: any, res: any) => {
    const { courseId, tenantId, role } = req.body;
    const userId = req.user.id;

    try {
      // 1. Verify user is a member of the tenant
      const { data: membership, error: memError } = await supabaseAdmin
        .from('memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (memError || !membership) {
        return res.status(403).json({ error: 'Unauthorized: You must be a member of this school to enroll' });
      }

      // 2. Check if already enrolled to provide a better error message
      const { data: existing, error: existError } = await supabaseAdmin
        .from('enrollments')
        .select('id')
        .eq('user_id', userId)
        .eq('course_id', courseId)
        .maybeSingle();
      
      if (existing) {
        return res.status(400).json({ error: 'You are already enrolled in this course' });
      }

      // 2.5 Check prerequisites
      const { data: courseData } = await supabaseAdmin
        .from('courses')
        .select('prerequisites')
        .eq('id', courseId)
        .single();
      
      if (courseData && courseData.prerequisites && courseData.prerequisites.length > 0) {
        const { data: completed } = await supabaseAdmin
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
      const { data: enrollment, error: enrollError } = await supabaseAdmin
        .from('enrollments')
        .insert([{
          user_id: userId,
          course_id: courseId,
          tenant_id: tenantId,
          role: role || 'student'
        }])
        .select()
        .single();

      if (enrollError) throw enrollError;

      // 4. Create notification for the user
      const { data: course } = await supabaseAdmin
        .from('courses')
        .select('title')
        .eq('id', courseId)
        .single();

      if (course) {
        await supabaseAdmin.rpc('create_notification', {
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
      const { data: superAdminMembership } = await supabaseAdmin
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
      const staticDir = path.join(__dirname, 'public', 'static-courses');
      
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

          logs.push(`Downloading: ${file.name} to ${currentPath.replace(__dirname, '')}...`);
          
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
      const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
      
      if (authError || !user) return res.status(401).json({ error: 'Invalid token' });

      // Check if user is super_admin
      const { data: membership } = await supabaseAdmin
        .from('tenant_memberships')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'super_admin')
        .single();

      if (!membership) {
        // Fallback check on memberships table if tenant_memberships is not the right one
        // Based on other routes, it uses 'memberships'
        const { data: membershipAlt } = await supabaseAdmin
          .from('memberships')
          .select('role')
          .eq('user_id', user.id)
          .eq('role', 'super_admin')
          .single();
          
        if (!membershipAlt) {
          return res.status(403).json({ error: 'Only super admins can verify sync' });
        }
      }

      const { data: subCourses } = await supabaseAdmin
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
      const { data: membership, error: memError } = await supabaseAdmin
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
          
          // Create Auth User
          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email: email.toLowerCase(),
            password: password || 'Nexus123!', // Default password if not provided
            email_confirm: true,
            user_metadata: { full_name: fullName, role: role || 'student' }
          });

          if (authError) throw authError;

          const newUserId = authData.user.id;

          // Update Profile (Trigger creates it, we update)
          await new Promise(resolve => setTimeout(resolve, 200));
          await supabaseAdmin.from('profiles').update({ grade, role: role || 'student' }).eq('id', newUserId);

          // Add Membership
          await supabaseAdmin.from('memberships').insert([{
            user_id: newUserId,
            tenant_id: tenantId,
            role: role || 'student'
          }]);

          results.success++;
        } catch (err: any) {
          results.errors.push({ email: user.email, error: err.message });
        }
      }

      // Log import
      await supabaseAdmin.from('bulk_import_logs').insert([{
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      let query = supabaseAdmin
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      // Update student profile with parent_id
      const { error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({ parent_id: parentId })
        .eq('id', studentId);

      if (updateError) throw updateError;

      // Add to parent_student table
      const { error: linkError } = await supabaseAdmin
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

  // Reset Password for User
  app.post('/api/admin/reset-password', authenticateUser, async (req: any, res: any) => {
    const { targetUserId, tenantId } = req.body;
    const userId = req.user.id;

    try {
      // Check admin
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { data: targetUser } = await supabaseAdmin.auth.admin.getUserById(targetUserId);
      if (!targetUser.user) return res.status(404).json({ error: 'User not found' });

      // Generate password reset link
      const { data, error } = await supabaseAdmin.auth.admin.generateLink({
        type: 'recovery',
        email: targetUser.user.email!,
      });

      if (error) throw error;

      res.json({ success: true, resetLink: data.properties.action_link });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create Subscription
  app.post('/api/subscriptions', authenticateUser, async (req: any, res: any) => {
    const { tenantId, planName } = req.body;
    const userId = req.user.id;

    try {
      // Calculate end date (30 days from now for monthly plans)
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(startDate.getDate() + 30);

      const { data, error } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
        supabaseAdmin
          .from('enrollments')
          .select('course_id')
          .eq('user_id', userId)
          .eq('tenant_id', tenantId),
        supabaseAdmin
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
      const { data: enrollments, error: enrollError } = await supabaseAdmin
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
        const { data: modules } = await supabaseAdmin
          .from('modules')
          .select('lessons(id)')
          .eq('course_id', course.id);
        
        const allLessonIds = modules?.flatMap(m => m.lessons.map((l: any) => l.id)) || [];
        const totalLessons = allLessonIds.length;

        // Get completed lessons for this user in this course
        let completedLessons = 0;
        if (totalLessons > 0) {
          const { count } = await supabaseAdmin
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
      const { data: membership, error: memError } = await supabaseAdmin
        .from('memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (memError || !membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
        return res.status(403).json({ error: 'Unauthorized: Only admins and teachers can create courses' });
      }

      // 2. Create Course
      const { data: courseData, error: courseError } = await supabaseAdmin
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
      const { data: students } = await supabaseAdmin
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

        await supabaseAdmin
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();
        
      if (!membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
        return res.status(403).json({ error: 'Unauthorized to edit courses in this school' });
      }

      // Check if course belongs to tenant
      const { data: course, error: fetchError } = await supabaseAdmin
        .from('courses')
        .select('id')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (fetchError || !course) {
        return res.status(404).json({ error: 'Course not found or access denied.' });
      }

      const { data, error } = await supabaseAdmin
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { data, error } = await supabaseAdmin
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { data, error } = await supabaseAdmin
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

  // Update Module Action
  app.put('/api/modules/:id', authenticateUser, async (req: any, res: any) => {
    const { id } = req.params;
    const { title, orderIndex, img_url, slug, metadata, tenantId } = req.body;
    const userId = req.user.id;

    try {
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { data, error } = await supabaseAdmin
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

  // Update Lesson Action
  app.put('/api/lessons/:id', authenticateUser, async (req: any, res: any) => {
    const { id } = req.params;
    const { title, orderIndex, img_url, slug, metadata, tenantId } = req.body;
    const userId = req.user.id;

    try {
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!['super_admin', 'school_admin', 'teacher'].includes(membership?.role)) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { data, error } = await supabaseAdmin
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
      const { data: membership, error: memError } = await supabaseAdmin
        .from('memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (memError || !membership || !['super_admin', 'school_admin', 'teacher'].includes(membership.role)) {
        return res.status(403).json({ error: 'Unauthorized: Only admins and teachers can generate demo courses' });
      }

      // Fetch activity types for mapping
      const { data: types } = await supabaseAdmin.from('activity_types').select('*');
      const typeMap = (types || []).reduce((acc: any, t) => ({ ...acc, [t.name]: t.id }), {});

      // 2. Create Course
      const { data: courseData, error: courseError } = await supabaseAdmin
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
      const { data: module1, error: module1Error } = await supabaseAdmin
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
      const { data: welcomeLesson, error: welcomeError } = await supabaseAdmin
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

      await supabaseAdmin.from('activities').insert({
        parent_id: welcomeLesson.id,
        parent_type: 'lesson',
        type_id: typeMap['html'],
        title: 'Welcome Letter',
        data: { html: '<h1>Welcome!</h1><p>We are excited to have you here. This course will teach you how to use our gamification features.</p>' },
        order_index: 0
      });

      // 5. Create Lesson 1.1
      const { data: lesson1, error: lesson1Error } = await supabaseAdmin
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
      await supabaseAdmin.from('activities').insert([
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
      const { data: module2, error: module2Error } = await supabaseAdmin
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
      const { data: lesson2, error: lesson2Error } = await supabaseAdmin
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
      await supabaseAdmin.from('activities').insert([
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
      const { data: module3, error: module3Error } = await supabaseAdmin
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
      const { data: lesson3, error: lesson3Error } = await supabaseAdmin
        .from('lessons')
        .insert({
          module_id: module3.id,
          title: 'Final Challenge',
          order_index: 0
        })
        .select()
        .single();

      if (lesson3Error) throw lesson3Error;

      await supabaseAdmin.from('activities').insert([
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
      const { data: students } = await supabaseAdmin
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

        await supabaseAdmin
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
        const { data: xid } = await supabaseAdmin.rpc('xapi_score', xapiParams);
        results.xapi = xid;
      } else if (verb === 'end') {
        xapiParams.p_success = eventType.includes('passed') || metadata.passed;
        xapiParams.p_completion = true;
        xapiParams.p_duration = duration;
        const { data: xid } = await supabaseAdmin.rpc('xapi_end', xapiParams);
        results.xapi = xid;
      } else {
        xapiParams.p_verb = verb;
        const { data: xid } = await supabaseAdmin.rpc('xapi_store', xapiParams);
        results.xapi = xid;
      }

      // 2. Track Gamification
      const { data: gSuccess, error: gError } = await supabaseAdmin.rpc('track_learning_event', {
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
        const { data: integrations } = await supabaseAdmin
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
                
                await supabaseAdmin.from('sync_logs').insert([{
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
      const resolvedSessionId = await resolveSessionUuid(supabaseAdmin, sessionId);
      const { data, error } = await supabaseAdmin.rpc('xapi_start', {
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
      const resolvedSessionId = await resolveSessionUuid(supabaseAdmin, sessionId);
      const { data, error } = await supabaseAdmin.rpc('xapi_end', {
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
      const resolvedSessionId = await resolveSessionUuid(supabaseAdmin, sessionId);
      const { data, error } = await supabaseAdmin.rpc('xapi_score', {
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
      const resolvedSessionId = await resolveSessionUuid(supabaseAdmin, sessionId);
      const { data, error } = await supabaseAdmin.rpc('xapi_store', {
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
      let query = supabaseAdmin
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!membership || !['super_admin', 'school_admin'].includes(membership.role)) {
        return res.status(403).json({ error: 'Unauthorized: Only admins can manage integrations' });
      }

      const { data, error } = await supabaseAdmin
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
      const { data: integration, error: intError } = await supabaseAdmin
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

      const { data: log, error: logError } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
      const { data, error } = await supabaseAdmin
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
    const { slug } = req.params;
    
    try {
      // Get course by slug or ID
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
      
      let query = supabaseAdmin.from('courses').select('*');
      if (isUUID) {
        query = query.or(`slug.eq.${slug},id.eq.${slug}`);
      } else {
        query = query.eq('slug', slug);
      }
      
      let { data: course, error: courseError } = await query.limit(1).maybeSingle();

      // If not found in courses, check if it's a subcourse ID or slug
      if (!course) {
        let scQuery = supabaseAdmin.from('sub_courses').select('course_id');
        if (isUUID) {
          scQuery = scQuery.or(`slug.eq.${slug},id.eq.${slug}`);
        } else {
          scQuery = scQuery.eq('slug', slug);
        }
        
        const { data: subCourse } = await scQuery.limit(1).maybeSingle();
        
        if (subCourse) {
          const { data: parentCourse } = await supabaseAdmin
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
      const { data: permissions } = await supabaseAdmin
        .from('course_permissions')
        .select('*')
        .eq('course_id', course.id);

      // Get subcourses, modules, and lessons
      const { data: subCourses } = await supabaseAdmin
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
      const { data: directModules } = await supabaseAdmin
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

  // ── Course V2 API (with activity_data in lesson metadata) ──
  app.get("/api/course-v2/:slug", authenticateUser, async (req, res) => {
    const { slug } = req.params;
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
      let query = supabaseAdmin.from('courses').select('*');
      if (isUUID) query = query.or(`slug.eq.${slug},id.eq.${slug}`);
      else query = query.eq('slug', slug);
      let { data: course } = await query.limit(1).maybeSingle();
      if (!course) {
        const scQuery = isUUID
          ? supabaseAdmin.from('sub_courses').select('course_id').or(`slug.eq.${slug},id.eq.${slug}`)
          : supabaseAdmin.from('sub_courses').select('course_id').eq('slug', slug);
        const { data: sc } = await scQuery.limit(1).maybeSingle();
        if (sc) {
          const { data: pc } = await supabaseAdmin.from('courses').select('*').eq('id', sc.course_id).limit(1).maybeSingle();
          course = pc;
        }
      }
      if (!course) return res.status(404).json({ error: "Course not found" });

      const { data: subCourses } = await supabaseAdmin
        .from('sub_courses')
        .select('*, modules(*, lessons(*))')
        .eq('course_id', course.id)
        .order('order_index');

      const enriched = subCourses?.map(sc => ({
        ...sc,
        modules: sc.modules.map((m: any) => ({
          ...m,
          lessons: m.lessons.sort((a: any, b: any) => a.order_index - b.order_index)
        })).sort((a: any, b: any) => a.order_index - b.order_index)
      })) || [];

      res.json({ success: true, course, subCourses: enriched });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── Course V2 Lightweight Structure API ──
  app.get("/api/course-v2/:slug/structure", contentReadLimiter, async (req, res) => {
    const { slug } = req.params;
    try {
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
        else query = query.eq('slug', slug);
        const { data } = await query.limit(1).maybeSingle();
        course = data || null;
      }

      // Resolve a subcourse slug/id to its parent course, year-scoped.
      if (!course && !isUUID) {
        const { data: sc } = await supabaseAdmin
          .from('sub_courses').select('course_id').eq('slug', slug).limit(1).maybeSingle();
        if (sc) {
          const { data: pc } = await supabaseAdmin
            .from('courses').select('id, title, subject, slug, is_global, img_url, metadata')
            .eq('id', sc.course_id).limit(1).maybeSingle();
          course = pc || null;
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
        .select(SLIM_STRUCTURE_MODULES_SELECT)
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
            lessons: (m.lessons || [])
              .sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0))
              .map((l: any) => mapStructureLesson(l)),
          }))
        };
      });

      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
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
  app.get('/api/academic-years', async (req, res) => {
    try {
      const years = await listAvailableYears(supabaseAdmin);
      const active = await resolveAcademicYear(req, supabaseAdmin);
      res.json({ success: true, active_year: active, years });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // All versions of one logical course across years (version switcher).
  app.get('/api/course-v2/:slug/years', async (req, res) => {
    try {
      const versions = await listCourseVersions(supabaseAdmin, req.params.slug);
      if (versions.length > 0) {
        return res.json({ success: true, slug: req.params.slug, versions, source: 'course_year_map' });
      }
      // Fallback (pre-migration): the single row we know about.
      const { data: course } = await supabaseAdmin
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
      const { error } = await supabaseAdmin.rpc('create_academic_year', {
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
      const { error } = await supabaseAdmin.rpc('activate_academic_year', { p_year: year });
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
      const { data, error } = await supabaseAdmin.rpc('rollover_academic_year', {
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
      const { data, error } = await supabaseAdmin.rpc('fork_course_for_year', {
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
  app.get(["/api/course-v2/lessons/:id", "/api/lessons/:id/data"], contentReadLimiter, async (req, res) => {
    const { id } = req.params;
    try {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      let query = supabaseAdmin.from('lessons').select('*');
      if (isUUID) query = query.eq('id', id);
      else query = query.or(`slug.eq.${id},id.eq.${id}`);

      const { data: lesson, error } = await query.maybeSingle();
      if (error || !lesson) {
        return res.status(404).json({ error: "Lesson not found" });
      }

      // ── Academic-year guard ───────────────────────────────────────────────
      // A lesson id belongs to exactly one year's version. Surface the year so
      // the client can detect an archived lesson and badge it as read-only,
      // without ever blocking a legitimate deep link.
      let lessonAcademicYear: number | null = null;
      try {
        const { data: yearRow } = await supabaseAdmin
          .from('lessons').select('academic_year').eq('id', lesson.id).maybeSingle();
        lessonAcademicYear = yearRow?.academic_year ?? lesson.academic_year ?? null;
      } catch {
        lessonAcademicYear = (lesson as any).academic_year ?? null;
      }
      const requestedYear = parseYearParam(req);
      const yearToServe = lessonAcademicYear ?? requestedYear;
      if (requestedYear !== null && lessonAcademicYear !== null && requestedYear !== lessonAcademicYear) {
        // Explicit year mismatch: the referenced lesson belongs to another year.
        // Serving it is still correct (ids are unambiguous) but flag the drift.
        console.warn(`[course-v2] lesson ${lesson.id} belongs to year ${lessonAcademicYear}, requested ${requestedYear}`);
      }

      const rawLessonCode = (lesson.slug || '').split('_').pop() || '';
      const ad = lesson.metadata?.activity_data || {};
      const meta = lesson.metadata || {};

      let simulations = [];
      try {
        // 1. Fetch from lesson_simulations
        const { data: simRows } = await supabaseAdmin
          .from('lesson_simulations')
          .select('simulations(*)')
          .eq('lesson_id', lesson.id)
          .order('order_index', { ascending: true });
        simulations = (simRows || []).map((r: any) => r.simulations).filter(Boolean);
        
        // 2. Fetch from activities table (external_simulator)
        const { data: actRows } = await supabaseAdmin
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

      res.json({
        success: true,
        lesson: {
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
          html_file_enabled: meta.html_file_enabled ?? ad.html_file_enabled ?? true,
          html_view_enabled: meta.html_view_enabled ?? ad.html_view_enabled ?? true,
          lesson_html: lesson.html_url || meta.lesson_html || ad.lesson_html || meta.html_url || '',
          htmlfolder: meta.htmlfolder || ad.htmlfolder || '',
          classrooms: ad.classrooms || meta.classrooms || lesson.classrooms || [],
          classroomsid: ad.classroomsid || meta.classroomsid || lesson.classroomsid || [],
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
          // Academic-year versioning metadata (spread before `...meta` so an
          // existing metadata.academic_year, if any, still wins).
          academic_year: lessonAcademicYear,
          year_to_serve: yearToServe,
          ...meta
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── Course & Lesson Flashcards & Questions API (OpenLesson / Process) ──
  const handleGetCourseFlashcardsAndQuestions = async (req: any, res: any) => {
    try {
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
        String(req.query.completed_lesson_ids).split(',').forEach(id => completedLessonIds.add(id.trim()));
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
      const { data: membership } = await supabaseAdmin
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .single();

      if (!membership || !['super_admin', 'school_admin'].includes(membership.role)) {
        return res.status(403).json({ error: 'Unauthorized: Only admins can manage permissions' });
      }

      const { data, error } = await supabaseAdmin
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

  // Link Parent to Student (For Parent Dashboard — parity with api/index.ts)
  app.post('/api/link-student', authenticateUser, async (req: any, res: any) => {
    try {
      const { studentUsername, studentCode, studentIdentifier, tenantId } = req.body;
      const parentId = req.user.id;
      const rawIdentifier = studentIdentifier || studentCode || studentUsername || '';

      if (!String(rawIdentifier).trim()) {
        return res.status(400).json({ error: 'Missing required parameters (studentIdentifier or studentUsername).' });
      }

      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const SAFE_IDENTIFIER_RE = /^[\p{L}\p{N}._@+-]{2,64}$/u;

      const hasParentRole =
        ['parent', 'school_admin', 'super_admin'].includes(req.user?.role || req.user?.user_metadata?.role || '') ||
        (await isAuthorizedParentUser(supabaseAdmin, req.user));
      if (!hasParentRole) {
        return res.status(403).json({ error: 'Only parents or school admins can link students' });
      }

      const identifier = normalizeLoginIdentifier(String(rawIdentifier));
      if (!SAFE_IDENTIFIER_RE.test(identifier)) {
        return res.status(400).json({ error: 'Invalid student identifier format' });
      }

      const ZERO_UUID = '00000000-0000-0000-0000-000000000000';
      let resolvedTenantId: string | null =
        tenantId && UUID_RE.test(String(tenantId)) && String(tenantId) !== ZERO_UUID
          ? String(tenantId)
          : null;

      if (!resolvedTenantId) {
        const { data: parentMem } = await supabaseAdmin
          .from('memberships')
          .select('tenant_id')
          .eq('user_id', parentId)
          .limit(1)
          .maybeSingle();
        resolvedTenantId = parentMem?.tenant_id || null;

        if (!resolvedTenantId) {
          const { data: generalTenant } = await supabaseAdmin
            .from('tenants')
            .select('id')
            .eq('slug', 'general')
            .maybeSingle();
          resolvedTenantId = generalTenant?.id || null;
        }
      }

      // 1. Find the student by username or custom_id (profiles has NO student_code column)
      const upperIdentifier = identifier.toUpperCase();
      const { data: student, error: studentError } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, username, custom_id')
        .or(`username.eq."${identifier}",custom_id.eq."${identifier}",custom_id.eq."${upperIdentifier}"`)
        .maybeSingle();

      if (studentError || !student) {
        return res.status(404).json({ error: 'Student not found.' });
      }

      // 1.5. Find parent details
      const { data: parent } = await supabaseAdmin
        .from('profiles')
        .select('full_name, username')
        .eq('id', parentId)
        .maybeSingle();

      // 2. Check if already linked
      let existingQuery = supabaseAdmin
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
      const { error: insertError } = await supabaseAdmin
        .from('parent_student')
        .insert({
          parent_id: parentId,
          student_id: student.id,
          tenant_id: resolvedTenantId
        });

      if (insertError) throw insertError;

      // 4. Update student profile parent_id
      await supabaseAdmin.from('profiles').update({ parent_id: parentId }).eq('id', student.id);

      // 5. Send Notification to Student
      const parentName = parent?.full_name || parent?.username || 'ولي أمرك';
      await supabaseAdmin.from('notifications').insert({
        tenant_id: resolvedTenantId,
        user_id: student.id,
        title: 'تم ربط حساب ولي الأمر 👨‍👩‍👧',
        message: `تم ربط حساب ${parentName} بحسابك لمتابعة إنجازك الدراسي.`,
        type: 'info'
      });

      res.json({
        success: true,
        student: {
          id: student.id,
          full_name: student.full_name,
          username: student.username,
        },
      });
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

      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const SAFE_IDENTIFIER_RE = /^[\p{L}\p{N}._@+-]{2,64}$/u;
      const normalizedParentId = String(parentId).trim();
      if (!SAFE_IDENTIFIER_RE.test(normalizedParentId)) {
        return res.status(400).json({ error: 'Invalid parent identifier format' });
      }

      const parentOrFilter = UUID_RE.test(normalizedParentId)
        ? `id.eq."${normalizedParentId}",username.eq."${normalizedParentId}",custom_id.eq."${normalizedParentId}"`
        : `username.eq."${normalizedParentId}",custom_id.eq."${normalizedParentId}"`;

      // 1. Check if parent exists
      const { data: parent, error: parentError } = await supabaseAdmin
        .from('profiles')
        .select('id, custom_id, username, full_name')
        .or(parentOrFilter)
        .maybeSingle();

      if (parentError || !parent) {
        return res.status(404).json({ error: 'Parent not found.' });
      }

      // 1.5. Find student details
      const { data: student } = await supabaseAdmin
        .from('profiles')
        .select('full_name, username')
        .eq('id', studentId)
        .single();

      // 2. Check link
      const { data: existing } = await supabaseAdmin
        .from('parent_student')
        .select('id')
        .eq('parent_id', parent.id)
        .eq('student_id', studentId)
        .eq('tenant_id', tenantId)
        .maybeSingle();

      if (!existing) {
        // 3. Insert into parent_student
        const { error: insertError } = await supabaseAdmin
          .from('parent_student')
          .insert({
            parent_id: parent.id,
            student_id: studentId,
            tenant_id: tenantId
          });

        if (insertError) throw insertError;
        
        // Send Notification to Parent
        const studentName = student?.full_name || student?.username || 'A student';
        await supabaseAdmin.from('notifications').insert({
          tenant_id: tenantId,
          user_id: parent.id,
          title: 'Student Linked',
          message: `${studentName} has linked to your account as their parent.`,
          type: 'info'
        });
      }
      
      // 4. update profile parent_id
      await supabaseAdmin.from('profiles').update({ parent_id: parent.id }).eq('id', studentId);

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
        let memQuery = supabaseAdmin.from('memberships').select('user_id');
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
      let query = supabaseAdmin.from('profiles').select(`
        id,
        full_name,
        username
      `, { count: 'exact' });

      if (validUserIds) {
        query = query.in('id', validUserIds);
      }
      
      if (search) {
        query = query.or(`full_name.ilike.%${search}%,username.ilike.%${search}%`);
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
      let query = supabaseAdmin.from('courses').select('*', { count: 'exact' });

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
      let query = supabaseAdmin.from('activities').select(`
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
      const { data, error } = await supabaseAdmin.from('activity_types').select('*').order('name');
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get current user's enrollments and progress for active tenant
  app.get('/api/my-enrollments', async (req: any, res: any) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader ? authHeader.split(' ')[1] : null;
      let userId: string | null = null;

      if (token) {
        const { data: { user } } = await supabaseAdmin.auth.getUser(token).catch(() => ({ data: { user: null } }));
        if (user) userId = user.id;
      }

      if (!userId) {
        return res.json({
          success: true,
          enrollments: [],
          progress: []
        });
      }

      const { tenantId } = req.query;

      let enrollQuery = supabaseAdmin.from('enrollments').select('course_id').eq('user_id', userId);
      if (tenantId) {
        enrollQuery = enrollQuery.eq('tenant_id', tenantId);
      }
      const { data: enrollData } = await enrollQuery;
      const enrollments = enrollData ? enrollData.map((e: any) => e.course_id) : [];

      const { data: progressData } = await supabaseAdmin
        .from('user_progress')
        .select('lesson_id, status')
        .eq('user_id', userId);

      res.json({
        success: true,
        enrollments,
        progress: progressData || []
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Cloudflare R2 Endpoints
  app.post('/api/r2/upload-url', authenticateUser, async (req: any, res: any) => {
    try {
      const { filename, contentType } = req.body;
      if (!filename || !contentType) {
        return res.status(400).json({ error: 'filename and contentType are required' });
      }

      // Import inside the route handler to avoid issues if env vars are missing on startup
      const { generateUploadPresignedUrl } = await import('./src/services/r2Service');
      
      const key = `uploads/${Date.now()}-${filename}`;
      const url = await generateUploadPresignedUrl(key, contentType);
      
      // Also return the final public URL if configured
      const { getFileUrl } = await import('./src/services/r2Service');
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

      const { getFileUrl } = await import('./src/services/r2Service');
      const url = await getFileUrl(key as string);
      
      res.json({ success: true, url });
    } catch (err: any) {
      console.error('R2 Download Error:', err);
      res.status(500).json({ error: err.message });
    }
  });

/**
 * Derive a course's term/part from its subject_code slug:
 *   ...p2  -> term 2
 *   ...p1  -> term 1, UNLESS no ...p2 sibling exists (then it spans both terms -> 0)
 * Returns undefined when the slug carries no term suffix.
 */
function resolveCoursePartFromSlug(subjectCode: string | undefined, availableCodes: Set<string>): number | undefined {
  if (!subjectCode) return undefined;
  const code = String(subjectCode).trim().toLowerCase();
  if (code.endsWith('p2')) return 2;
  if (code.endsWith('p1')) {
    const base = code.slice(0, -2);
    return availableCodes.has(base + 'p2') ? 1 : 0;
  }
  return undefined;
}

  let cachedCoursesData: any[] | null = null;

  // Asynchronous pre-warm cache on server boot
  setTimeout(() => {
    try {
      const finalJsonDir = "E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output";
      if (fs.existsSync(finalJsonDir)) {
        const files = fs.readdirSync(finalJsonDir);
        const finalFiles = files.filter(f => f.endsWith('_final.json'));
        const subjectCodeSet = new Set(finalFiles.map(f => {
          try { return String(JSON.parse(fs.readFileSync(path.join(finalJsonDir, f), 'utf8')).subject_code || '').toLowerCase(); } catch { return ''; }
        }).filter(Boolean));
        cachedCoursesData = finalFiles.map(filename => {
          const filepath = path.join(finalJsonDir, filename);
          try {
            const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
            const units = data.units || [];
            let lessons_count = 0;
            let has_content = false;
            let has_html = false;
            let has_printed = false;
            let has_questions = false;
            let has_flashcards = false;
            let has_videos = false;
            let has_classroom = false;

            units.forEach((u: any) => {
              if (u.lessons && Array.isArray(u.lessons)) {
                lessons_count += u.lessons.length;
                u.lessons.forEach((l: any) => {
                  if (l.content_pages && l.content_pages.length > 0) has_content = true;
                  if (l.lesson_html) has_html = true;
                  if (l.start_page && l.end_page) has_printed = true;
                  if (l.questions && l.questions.length > 0) has_questions = true;
                  if (l.flashcards && l.flashcards.length > 0) has_flashcards = true;
                  if (l.youtube_resources && l.youtube_resources.length > 0) has_videos = true;
                  if (l.classroomsid && l.classroomsid.length > 0) has_classroom = true;
                });
              }
            });

            let partVal = data.term || data.part;
            if (!partVal && data.subject_code) {
              const resolved = resolveCoursePartFromSlug(String(data.subject_code), subjectCodeSet);
              if (resolved !== undefined) partVal = resolved;
            }

            return {
              id: filename,
              filename,
              title: data.subject_name || data.subject || filename,
              subject: data.subject_name || data.subject,
              grade: data.grade,
              part: partVal || 1,
              subject_code: data.subject_code,
              htmlfolder: resolveHtmlFolder(data),
              units_count: units.length,
              lessons_count,
              features: {
                has_content,
                has_html,
                has_printed,
                has_questions,
                has_flashcards,
                has_videos,
                has_classroom
              }
            };
          } catch (e) {
            return null;
          }
        }).filter(Boolean);
      }
    } catch (_e) {}
  }, 100);

  // ── Worker-style printed pages (7th Worker approach) ──
  // Generates an HTML page with stacked images from R2 bucket
  app.get('/api/printed-pages', (req: any, res: any) => {
    const { subject, unit, lesson, start, end, bucket } = req.query;
    const startPage = parseInt(start || '0');
    const endPage = parseInt(end || '0');

    if (!subject || !unit || !lesson || !startPage || !endPage) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    // Printed page images are in the IMAGE bucket, not the HTML bucket
    const imageBase = bucket || process.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
    const widths = [600, 900, 1200];
    const pages: number[] = [];
    for (let p = startPage; p <= endPage; p++) pages.push(p);

    const pagesHTML = pages.map((p: number) => {
      const src = `${imageBase}/${subject}/${unit}/${lesson}/page-${p}-w${widths[1]}.webp`;
      const srcset = widths.map((w: number) =>
        `${imageBase}/${subject}/${unit}/${lesson}/page-${p}-w${w}.webp ${w}w`
      ).join(', ');
      return `<div class="page"><img src="${src}" srcset="${srcset}" sizes="(max-width:768px) 100vw,960px" loading="lazy" alt="Page ${p}" decoding="async" /><div class="page-num">${p}</div></div>`;
    }).join('');

    const html = `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
      body{font-family:system-ui,sans-serif;margin:0;padding:20px;background:#f8fafc;color:#1e293b;}
      .page{margin-bottom:24px;padding:16px;background:#fff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.08);}
      .page img{width:100%;height:auto;border-radius:8px;display:block;}
      .page-num{text-align:center;font-size:.85rem;color:#94a3b8;margin-top:8px;}
      @media(prefers-color-scheme:dark){body{background:#0f172a;color:#e2e8f0;}.page{background:#1e293b;}}
    </style></head><body>${pagesHTML}</body></html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  });

  // ── Local HTML file server ──
  // Serves pre-generated HTML files from the subcourses directory
  // URL pattern: /api/html/<relative-path>
  app.use('/api/html', (req: any, res: any) => {
    const subPath = decodeURIComponent(req.url.replace(/^\//, ''));
    const baseDir = "C:\\Users\\har\\Desktop\\dataof\\subcourses";
    const filepath = path.join(baseDir, subPath);

    if (!filepath.startsWith(baseDir)) {
      return res.status(403).json({ error: "Forbidden" });
    }

    try {
      if (fs.existsSync(filepath) && fs.statSync(filepath).isFile()) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(fs.readFileSync(filepath, 'utf8'));
      }
      // Fallback 1: try unit-level file (strip lesson suffix l\d+)
      const unitMatch = subPath.match(/^(.+\/.+_)([a-z]+\d+)l\d+\.html$/i);
      if (unitMatch) {
        const unitPath = `${unitMatch[1]}${unitMatch[2]}.html`;
        const unitFilepath = path.join(baseDir, unitPath);
        if (fs.existsSync(unitFilepath) && fs.statSync(unitFilepath).isFile()) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          return res.send(fs.readFileSync(unitFilepath, 'utf8'));
        }
      }
      // Fallback 2: redirect to R2
      const htmlBucket = process.env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
      return res.redirect(`${htmlBucket}/${subPath}`);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  // ── Worker-style: serve HTML by subject/unit/lesson ID ──
  // URL: /api/html-by-id?subject=X&unit=X&lesson=X
  app.get('/api/html-by-id', (req: any, res: any) => {
    const { subject, unit, lesson } = req.query;
    if (!subject || !unit || !lesson) {
      return res.status(400).json({ error: "Missing params" });
    }
    // Try local file first, then fallback to R2
    const htmlBucket = process.env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
    const htmlFile = `${subject}_${unit}${lesson}.html`;
    const localDir = "C:\\Users\\har\\Desktop\\dataof\\subcourses";
    const localPath = path.join(localDir, subject, htmlFile);
    try {
      if (fs.existsSync(localPath)) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(fs.readFileSync(localPath, 'utf8'));
      }
    } catch (_e) {}
    return res.redirect(`${htmlBucket}/${subject}/${htmlFile}`);
  });

  // ── Worker-style: generate HTML from content_pages ──
  // URL: /api/content-html?subject=X&unit=X&lesson=X
  app.get('/api/content-html', (req: any, res: any) => {
    const { subject, unit, lesson } = req.query;
    if (!subject || !unit || !lesson) {
      return res.status(400).json({ error: "Missing params" });
    }
    // Redirect to printed-pages as fallback (most lessons use printed pages)
    const imageBucket = process.env.VITE_R2_IMAGE_PAGES_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
    const html = `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
      body{font-family:system-ui,sans-serif;margin:0;padding:20px;background:#f8fafc;color:#1e293b;text-align:center;padding-top:80px;}
      @media(prefers-color-scheme:dark){body{background:#0f172a;color:#e2e8f0;}}
    </style></head><body><p>المحتوى غير متوفر حالياً</p></body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  });

  // Local classrooms server endpoint
  app.use('/api/classrooms', (req: any, res: any) => {
    const urlPath = req.url; // Express app.use keeps the remaining path in req.url
    const classroomsDir = "D:\\projects\\openMAIC\\data\\classrooms";
    const exportsDir = "E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output\\exports";

    if (urlPath === '/' || urlPath === '') {
      try {
        if (!fs.existsSync(classroomsDir)) {
          return res.json([]);
        }
        const jsonFiles = fs.readdirSync(classroomsDir).filter((f: string) => f.endsWith('.json'));
        const list = jsonFiles.map((filename: string) => {
          const filepath = path.join(classroomsDir, filename);
          try {
            const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
            return {
              id: data.id || filename.replace('.json', ''),
              name: data.stage?.name || '',
              scenes: data.scenes?.length || 0,
            };
          } catch (_err) {
            return { id: filename.replace('.json', ''), name: '', scenes: 0 };
          }
        });
        return res.json(list);
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    }

    const match = urlPath.match(/^\/([^/]+)(.*)$/);
    if (!match) {
      return res.status(400).json({ error: "Invalid classroom path" });
    }

    const classroomId = match[1];
    const remainingPath = match[2];

    if (remainingPath === '/classroom.zip') {
      const filepath = path.join(exportsDir, `${classroomId}.maic.zip`);
      try {
        if (fs.existsSync(filepath)) {
          res.setHeader('Content-Type', 'application/zip');
          return res.send(fs.readFileSync(filepath));
        } else {
          return res.status(404).json({ error: "Classroom ZIP not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    } else if (remainingPath === '/classroom.json') {
      const filepath = path.join(classroomsDir, `${classroomId}.json`);
      const assetsDir = path.join(classroomsDir, classroomId);
      let hasAssets = false;
      try {
        if (fs.existsSync(assetsDir)) {
          hasAssets = fs.readdirSync(assetsDir).length > 0;
        }
      } catch (_e) {}

      try {
        if (fs.existsSync(filepath)) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-Has-Assets', hasAssets ? 'true' : 'false');
          return res.send(fs.readFileSync(filepath, 'utf8'));
        } else {
          return res.status(404).json({ error: "Classroom not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    } else {
      const filepath = path.join(classroomsDir, classroomId, remainingPath);
      try {
        if (fs.existsSync(filepath) && fs.statSync(filepath).isFile()) {
          const ext = path.extname(filepath).toLowerCase();
          let contentType = 'application/octet-stream';
          if (ext === '.mp3') contentType = 'audio/mpeg';
          else if (ext === '.wav') contentType = 'audio/wav';
          else if (ext === '.png') contentType = 'image/png';
          else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
          else if (ext === '.svg') contentType = 'image/svg+xml';
          else if (ext === '.json') contentType = 'application/json';
          
          res.setHeader('Content-Type', contentType);
          return res.send(fs.readFileSync(filepath));
        } else {
          return res.status(404).json({ error: "Asset not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    }
  });

  // ── Generic Proxy to bypass CORS (Hardened against SSRF & Reflected XSS) ──
  app.get('/api/proxy', async (req: any, res: any) => {
    const targetUrl = req.query.url;
    if (!targetUrl) {
      return res.status(400).json({ error: "Missing url parameter" });
    }
    try {
      // Only allow HTTPS from R2, Supabase, and authoritative domain lms-yemen.com
      const allowed = ['r2.dev', 'cloudflarestorage.com', 'supabase.co', 'lms-yemen.com'];
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:') {
        return res.status(403).json({ error: 'Only HTTPS URLs are allowed' });
      }
      const isAllowedHost = allowed.some(h => parsed.hostname === h || parsed.hostname.endsWith('.' + h));
      if (!isAllowedHost) {
        return res.status(403).json({ error: 'Untrusted origin' });
      }

      const fetchRes = await fetch(targetUrl);
      if (!fetchRes.ok) {
        return res.status(fetchRes.status).json({ error: `Proxy fetch failed: ${fetchRes.statusText}` });
      }
      res.setHeader('Access-Control-Allow-Origin', '*');
      const contentType = fetchRes.headers.get('content-type') || 'application/octet-stream';
      if (contentType.includes('text/html') || contentType.includes('image/svg+xml')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
      }
      res.setHeader('Content-Type', contentType);
      const buf = Buffer.from(await fetchRes.arrayBuffer());
      return res.send(buf);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/courses2', (req: any, res: any) => {
    try {
      if (cachedCoursesData && cachedCoursesData.length > 0) {
        return res.json(cachedCoursesData);
      }
      const finalJsonDir = "E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output";
      if (!fs.existsSync(finalJsonDir)) {
        return res.json([
          {
            id: 'demo_math',
            filename: 'demo_math_final.json',
            title: 'الرياضيات - الصف السابع',
            subject: 'رياضيات',
            grade: 7,
            part: 1,
            subject_code: 'math7p1',
            units_count: 5,
            lessons_count: 24,
            has_content: true,
            has_html: true,
            has_printed: true,
            has_questions: true,
            has_flashcards: true,
            has_videos: true,
            has_classroom: true
          }
        ]);
      }
      const files = fs.readdirSync(finalJsonDir);
      const finalFiles = files.filter(f => f.endsWith('_final.json'));
      const subjectCodeSet = new Set(finalFiles.map(f => {
        try { return String(JSON.parse(fs.readFileSync(path.join(finalJsonDir, f), 'utf8')).subject_code || '').toLowerCase(); } catch { return ''; }
      }).filter(Boolean));
      
      const rawCoursesData = finalFiles.map(filename => {
        const filepath = path.join(finalJsonDir, filename);
        try {
          const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
          const units = data.units || [];
          let lessons_count = 0;
          let has_content = false;
          let has_html = false;
          let has_printed = false;
          let has_questions = false;
          let has_flashcards = false;
          let has_videos = false;
          let has_classroom = false;

          units.forEach((u: any) => {
            if (u.lessons && Array.isArray(u.lessons)) {
              lessons_count += u.lessons.length;
              u.lessons.forEach((l: any) => {
                if (l.content_pages && l.content_pages.length > 0) has_content = true;
                if (l.lesson_html) has_html = true;
                if (l.start_page && l.end_page) has_printed = true;
                if (l.questions && l.questions.length > 0) has_questions = true;
                if (l.flashcards && l.flashcards.length > 0) has_flashcards = true;
                if (l.youtube_resources && l.youtube_resources.length > 0) has_videos = true;
                if (l.classroomsid && l.classroomsid.length > 0) has_classroom = true;
              });
            }
          });

          let partVal = data.term || data.part;
          if (!partVal && data.subject_code) {
            const resolved = resolveCoursePartFromSlug(String(data.subject_code), subjectCodeSet);
            if (resolved !== undefined) partVal = resolved;
          }

          return {
            id: filename,
            filename,
            title: data.subject_name || data.subject || filename,
            subject: data.subject_name || data.subject,
            grade: data.grade,
            part: partVal || 1,
            subject_code: data.subject_code,
            parent_subject_code: data.parent_subject_code || null,
            htmlfolder: resolveHtmlFolder(data),
            units_count: units.length,
            lessons_count,
            features: {
              has_content,
              has_html,
              has_printed,
              has_questions,
              has_flashcards,
              has_videos,
              has_classroom
            }
          };
        } catch (e) {
          return null;
        }
      }).filter(Boolean);
      
      const masterCoursesMap = new Map();
      const standaloneCourses: any[] = [];
      
      rawCoursesData.forEach((course: any) => {
        if (course.parent_subject_code && course.parent_subject_code !== "") {
          if (!masterCoursesMap.has(course.parent_subject_code)) {
            masterCoursesMap.set(course.parent_subject_code, {
              id: course.parent_subject_code,
              filename: course.filename, 
              title: "التربية الإسلامية", 
              subject: course.parent_subject_code,
              grade: course.grade,
              part: course.part,
              subject_code: course.parent_subject_code,
              is_master: true,
              units_count: course.units_count,
              lessons_count: course.lessons_count,
              features: { ...course.features },
              subcourses: [course]
            });
          } else {
            const master = masterCoursesMap.get(course.parent_subject_code);
            master.units_count += course.units_count;
            master.lessons_count += course.lessons_count;
            master.subcourses.push(course);
            // OR features
            for (const key in course.features) {
              master.features[key] = master.features[key] || course.features[key];
            }
          }
        } else {
          standaloneCourses.push(course);
        }
      });
      
      const coursesData = [...standaloneCourses, ...Array.from(masterCoursesMap.values())];

      cachedCoursesData = coursesData;
      res.json(coursesData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/courses2/:filename', (req: any, res: any) => {
    try {
      const { filename } = req.params;
      const finalJsonDir = "E:\\Books\\schoolpook\\OCR-Deployment\\input\\1th\\workflow\\output";
      const filepath = path.join(finalJsonDir, filename);
      
      if (!fs.existsSync(filepath)) {
        return res.status(404).json({ error: 'Course not found' });
      }
      
      const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Attach API 404 JSON fallback, Sentry Express error handler, and final JSON error middleware
  registerApiErrorHandlers(app);

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      maxAge: '1y',
      immutable: true,
      setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.endsWith('.html') || normalized.endsWith('sw.js') || normalized.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      }
    }));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    const CANDIDATE_PORTS = [
      Number(process.env.PORT) || 3000,
      4000,
      5000,
      8000,
      3500
    ];

    let candidateIndex = 0;

    const startListening = (port: number, host: string) => {
      const server = app.listen(port, host, () => {
        const displayHost = host === '0.0.0.0' ? 'localhost' : host;
        console.log(`\n🚀 LMS Server running on http://${displayHost}:${port}`);
      });

      server.on('error', (err: any) => {
        if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
          console.warn(`⚠️ Port ${port} on ${host} is unavailable (${err.code}: Windows Hyper-V port reservation or occupied).`);
          candidateIndex++;
          if (candidateIndex < CANDIDATE_PORTS.length) {
            const nextPort = CANDIDATE_PORTS[candidateIndex];
            console.log(`👉 Automatically switching to candidate port ${nextPort}...`);
            startListening(nextPort, host);
          } else if (port < 9000) {
            const nextPort = port + 1;
            console.log(`👉 Trying next port ${nextPort}...`);
            startListening(nextPort, host);
          } else {
            console.error(`❌ All candidate ports exhausted:`, err);
          }
        } else {
          console.error(`❌ Server listen error:`, err);
        }
      });
    };

    startListening(CANDIDATE_PORTS[0], HOST);
  }
}

startServer().catch(console.error);
