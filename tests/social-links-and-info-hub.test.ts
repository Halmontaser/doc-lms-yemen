import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  OFFICIAL_DOCS_URL,
  OFFICIAL_WEBSITE_URL,
  PLAY_STORE_URL,
  DEFAULT_SOCIAL_LINKS,
  getVisibleSocialLinks,
  type SocialLinksConfig,
} from '../src/lib/supportContact';
import {
  registerYemenPrivacyAndConfigRoutes,
  invalidateSystemConfigCache,
} from '../api/_lib/yemen_privacy_router';
import {
  createRequireSuperAdmin,
  registerSuperAdminRoutes,
} from '../api/_lib/super_admin_router';
import {
  DynamicSocialIcons,
  AboutUsDialog,
  RateUsDialog,
  ContactUsCard,
  PlatformInfoStrip,
} from '../src/components/common/PlatformInfoHub';

describe('Task 6: Dynamic Social Links, Docs URL & Cross-Role Platform Info Hub', () => {
  it('1. OFFICIAL_DOCS_URL uses https://docs.lms-yemen.com and owned files have zero doc.lms-yemen.com or lms-yem.com typos', () => {
    assert.strictEqual(OFFICIAL_DOCS_URL, 'https://docs.lms-yemen.com');
    assert.strictEqual(OFFICIAL_WEBSITE_URL, 'https://lms-yemen.com');
    assert.strictEqual(
      PLAY_STORE_URL,
      'https://play.google.com/store/apps/details?id=com.lmsyemen.expo'
    );

    const ownedFiles = [
      'src/lib/supportContact.ts',
      'src/pages/DownloadAppPage.tsx',
      'src/pages/PrivacyPolicyPage.tsx',
      'src/pages/PublicAccountDeletionPage.tsx',
      'src/components/Settings.tsx',
      'src/components/ParentDashboard.tsx',
      'src/components/common/PlatformInfoHub.tsx',
      'api/_lib/yemen_privacy_router.ts',
      'api/_lib/super_admin_router.ts',
      'supabase/migrations/20261214000001_seed_social_links_config.sql',
    ];

    for (const relPath of ownedFiles) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert.ok(
        !content.includes('doc.lms-yemen.com'),
        `${relPath} must not contain broken doc.lms-yemen.com`
      );
      assert.ok(
        !content.includes('lms-yem.com'),
        `${relPath} must not contain typo lms-yem.com`
      );
    }
  });

  it('2. getVisibleSocialLinks strictly hides disabled, empty, whitespace, and non-http(s) channels', () => {
    const sample: SocialLinksConfig = {
      ...DEFAULT_SOCIAL_LINKS,
      x: { enabled: true, url: 'https://x.com/lms_yemen' },
      facebook: { enabled: false, url: 'https://facebook.com/lmsyemen' },
      telegram: { enabled: true, url: '   ' },
      youtube: { enabled: true, url: 'javascript:alert(1)' },
      instagram: { enabled: true, url: '' },
      tiktok: { enabled: false, url: '' },
      whatsapp: { enabled: true, url: 'https://wa.me/967777490306' },
      docs: { enabled: true, url: 'https://docs.lms-yemen.com' },
      website: { enabled: true, url: 'https://lms-yemen.com' },
    };

    const visible = getVisibleSocialLinks(sample);
    const keys = visible.map((item) => item.key);
    assert.deepStrictEqual(keys, ['x', 'whatsapp', 'docs', 'website']);
    assert.strictEqual(visible.some((v) => v.key === 'facebook'), false);
    assert.strictEqual(visible.some((v) => v.key === 'telegram'), false);
    assert.strictEqual(visible.some((v) => v.key === 'youtube'), false);
    assert.strictEqual(visible.some((v) => v.key === 'instagram'), false);
    assert.strictEqual(visible.some((v) => v.key === 'tiktok'), false);
  });

  it('3. DynamicSocialIcons renders only enabled valid links and returns empty markup when none are visible', () => {
    const allDisabled: SocialLinksConfig = {
      x: { enabled: false, url: 'https://x.com/test' },
      facebook: { enabled: false, url: '' },
      telegram: { enabled: false, url: '' },
      youtube: { enabled: false, url: '' },
      instagram: { enabled: false, url: '' },
      tiktok: { enabled: false, url: '' },
      whatsapp: { enabled: false, url: '' },
      docs: { enabled: false, url: '' },
      website: { enabled: false, url: '' },
    };

    const emptyHtml = renderToStaticMarkup(
      React.createElement(DynamicSocialIcons, { links: allDisabled })
    );
    assert.strictEqual(emptyHtml, '', 'Must render null when zero links are visible');

    const partialHtml = renderToStaticMarkup(
      React.createElement(DynamicSocialIcons, {
        links: {
          ...allDisabled,
          docs: { enabled: true, url: 'https://docs.lms-yemen.com' },
          x: { enabled: true, url: 'https://x.com/lms_yemen' },
        },
      })
    );
    assert.ok(partialHtml.includes('https://docs.lms-yemen.com'));
    assert.ok(partialHtml.includes('https://x.com/lms_yemen'));
    assert.ok(!partialHtml.includes('facebook.com'));
  });

  it('4. RateUsDialog is Google Play compliant: always renders neutral Play link for 1..5 stars and zero reward/points copy', () => {
    for (const stars of [1, 2, 3, 4, 5]) {
      const html = renderToStaticMarkup(
        React.createElement(RateUsDialog, {
          isOpen: true,
          onClose: () => {},
          initialRating: stars,
        })
      );
      assert.ok(
        html.includes(PLAY_STORE_URL),
        `RateUsDialog with ${stars} star(s) must still include neutral Google Play Store link`
      );
      assert.ok(
        html.includes('Google Play'),
        `RateUsDialog with ${stars} star(s) must mention Google Play neutrally`
      );
      for (const forbidden of ['نقطة', 'نقاط', 'مكافأة', 'هدية', 'جائزة', 'عملات', 'coins', 'reward']) {
        assert.ok(
          !html.toLowerCase().includes(forbidden.toLowerCase()),
          `RateUsDialog must NOT incentivize rating with "${forbidden}"`
        );
      }
    }
  });

  it('5. AboutUsDialog, ContactUsCard & PlatformInfoStrip render Arabic RTL content and docs.lms-yemen.com', () => {
    const aboutHtml = renderToStaticMarkup(
      React.createElement(AboutUsDialog, {
        isOpen: true,
        onClose: () => {},
        socialLinks: DEFAULT_SOCIAL_LINKS,
      })
    );
    assert.ok(aboutHtml.includes('عن المدرسة الرقمية الذكية'));
    assert.ok(aboutHtml.includes('https://docs.lms-yemen.com'));
    assert.ok(aboutHtml.includes('https://lms-yemen.com'));

    const contactHtml = renderToStaticMarkup(
      React.createElement(ContactUsCard, { socialLinks: DEFAULT_SOCIAL_LINKS })
    );
    assert.ok(contactHtml.includes('support@lms-yemen.com'));
    assert.ok(contactHtml.includes('https://docs.lms-yemen.com'));
    assert.ok(contactHtml.includes('عن المنصة'));
    assert.ok(contactHtml.includes('قيّم التطبيق'));

    const stripHtml = renderToStaticMarkup(
      React.createElement(PlatformInfoStrip, { socialLinks: DEFAULT_SOCIAL_LINKS })
    );
    assert.ok(stripHtml.includes('https://docs.lms-yemen.com'));
    assert.ok(stripHtml.includes('عن المنصة'));
    assert.ok(stripHtml.includes('قيّم التطبيق'));
  });

  describe('6. Backend API: GET /api/v1/config/social_links & PUT /api/super-admin/config/social-links', () => {
    let server: http.Server;
    let baseUrl: string;
    let storedSocialLinks: any = null;

    before(async () => {
      invalidateSystemConfigCache('social_links');
      const testApp = express();
      testApp.use(express.json());

      const mockAdmin: any = {
        auth: {
          getUser: async () => ({ data: { user: null }, error: new Error('mock auth') }),
        },
        from: (table: string) => {
          if (table === 'system_app_config') {
            return {
              select: () => ({
                eq: (_col: string, keyVal: string) => ({
                  eq: () => ({
                    maybeSingle: async () => {
                      if (keyVal === 'social_links' && storedSocialLinks) {
                        return {
                          data: {
                            key: 'social_links',
                            value: storedSocialLinks,
                            updated_at: new Date().toISOString(),
                          },
                          error: null,
                        };
                      }
                      return { data: null, error: null };
                    },
                  }),
                }),
              }),
              upsert: async (row: any) => {
                if (row?.key === 'social_links') {
                  storedSocialLinks = row.value;
                }
                return { error: null };
              },
            };
          }
          if (table === 'profiles') {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: null, error: null }),
                }),
              }),
            };
          }
          if (table === 'memberships') {
            const chain: any = {
              eq: () => chain,
              maybeSingle: async () => ({ data: null, error: null }),
            };
            return { select: () => chain };
          }
          return {
            select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
          };
        },
      };

      const getAdmin = () => mockAdmin;
      const authUser = (req: any, res: any, next: any) => {
        if (!req.headers.authorization) return res.status(401).json({ error: 'Unauthorized' });
        const role = String(req.headers['x-user-role'] || 'student');
        req.user = { id: String(req.headers['x-user-id'] || 'usr-1'), user_metadata: { role } };
        next();
      };

      // Verify createRequireSuperAdmin is respected
      createRequireSuperAdmin(getAdmin);
      registerYemenPrivacyAndConfigRoutes(testApp, getAdmin, authUser);
      registerSuperAdminRoutes(testApp, getAdmin, authUser);

      await new Promise<void>((resolve) => {
        server = testApp.listen(0, () => {
          const addr = server.address() as any;
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolve();
        });
      });
    });

    after(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    it('returns normalized DEFAULT_SOCIAL_LINKS when DB row is missing', async () => {
      const res = await fetch(`${baseUrl}/api/v1/config/social_links`);
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.data.docs.enabled, true);
      assert.strictEqual(json.data.docs.url, 'https://docs.lms-yemen.com');
      assert.strictEqual(json.data.website.enabled, true);
      assert.strictEqual(json.data.website.url, 'https://lms-yemen.com');
      assert.strictEqual(json.data.whatsapp.enabled, true);
      assert.strictEqual(json.data.x.enabled, false);
      assert.strictEqual(json.data.x.url, '');
    });

    it('enforces authentication and super_admin role on PUT /api/super-admin/config/social-links', async () => {
      const unauth = await fetch(`${baseUrl}/api/super-admin/config/social-links`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(DEFAULT_SOCIAL_LINKS),
      });
      assert.strictEqual(unauth.status, 401);

      const nonAdmin = await fetch(`${baseUrl}/api/super-admin/config/social-links`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test',
          'x-user-role': 'student',
          'x-user-id': 'std-1',
        },
        body: JSON.stringify(DEFAULT_SOCIAL_LINKS),
      });
      assert.strictEqual(nonAdmin.status, 403);
    });

    it('rejects javascript: URLs with 400 and persists normalized valid URLs + invalidates cache', async () => {
      const badRes = await fetch(`${baseUrl}/api/super-admin/config/social-links`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test',
          'x-user-role': 'super_admin',
          'x-user-id': 'default-super-admin',
        },
        body: JSON.stringify({
          ...DEFAULT_SOCIAL_LINKS,
          x: { enabled: true, url: 'javascript:alert(document.cookie)' },
        }),
      });
      assert.strictEqual(badRes.status, 400);

      const goodPayload = {
        ...DEFAULT_SOCIAL_LINKS,
        x: { enabled: true, url: '  https://x.com/lms_yemen  ' },
        telegram: { enabled: true, url: 'https://t.me/lms_yemen' },
        facebook: { enabled: false, url: '' },
      };

      const saveRes = await fetch(`${baseUrl}/api/super-admin/config/social-links`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test',
          'x-user-role': 'super_admin',
          'x-user-id': 'default-super-admin',
        },
        body: JSON.stringify(goodPayload),
      });
      assert.strictEqual(saveRes.status, 200);
      const saveJson = await saveRes.json();
      assert.strictEqual(saveJson.success, true);
      assert.strictEqual(saveJson.data.x.enabled, true);
      assert.strictEqual(saveJson.data.x.url, 'https://x.com/lms_yemen');

      // Cache must be invalidated so public GET reflects new state immediately
      const getRes = await fetch(`${baseUrl}/api/v1/config/social_links`);
      assert.strictEqual(getRes.status, 200);
      const getJson = await getRes.json();
      assert.strictEqual(getJson.data.x.enabled, true);
      assert.strictEqual(getJson.data.x.url, 'https://x.com/lms_yemen');
      assert.strictEqual(getJson.data.telegram.url, 'https://t.me/lms_yemen');
    });
  });
});
