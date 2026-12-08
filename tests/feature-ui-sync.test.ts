const mockStorage: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => (k in mockStorage ? mockStorage[k] : null),
  setItem: (k: string, v: string) => {
    mockStorage[k] = String(v);
  },
  removeItem: (k: string) => {
    delete mockStorage[k];
  },
  clear: () => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
  },
};

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { createFeatureGate } from '../api/_lib/feature_controller_router';
import { BackendFeatureConfigSyncService } from '../api/_lib/feature_config_sync';
import {
  FrontendFeatureConfigSyncClient,
  type SyncStorageLike,
} from '../src/features/core/featureConfigSync';
import {
  DEFAULT_UI_SETTINGS,
  hasForbiddenUserMetadataKeys,
  resolveEffectiveUiSettings,
} from '../src/features/core/uiSettings.types';
import { getCourseDailyDownloadStatus } from '../src/services/unitOfflineManager';

function createMemorySyncStorage(): SyncStorageLike {
  const map: Record<string, string> = {};
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
  };
}

function createFakeAdmin() {
  const systemConfig = new Map<string, { key: string; value: any; is_public: boolean; updated_at: string }>();
  const userPrefs = new Map<string, { user_id: string; ui_settings: any; ui_settings_version: number; updated_at: string }>();
  const auditRows: any[] = [];
  const featureAuditAttempted: any[] = [];
  const featureOverrides: Array<{ id: string; updated_at: string }> = [];
  const updatedAuthMeta: Array<{ userId: string; user_metadata: any }> = [];

  systemConfig.set('ui_settings', {
    key: 'ui_settings',
    value: { ...DEFAULT_UI_SETTINGS },
    is_public: true,
    updated_at: '2026-12-08T00:00:00.000Z',
  });

  const admin: any = {
    auth: {
      admin: {
        async getUserById(uid: string) {
          return {
            data: {
              user: {
                id: uid,
                user_metadata: { full_name: 'طالب مجتهد', custom_id: 'STU-9999-1001', role: 'student' },
              },
            },
          };
        },
        async updateUserById(uid: string, payload: { user_metadata: any }) {
          updatedAuthMeta.push({ userId: uid, user_metadata: payload.user_metadata });
          return { data: { user: { id: uid, user_metadata: payload.user_metadata } }, error: null };
        },
      },
    },
    async rpc() {
      return {
        data: {
          'student-tracking': { state: 'enabled', is_core: true },
          deeptutor: { state: 'enabled', unlock_cost: 40 },
        },
        error: null,
      };
    },
    from(table: string) {
      let eqKey: string | null = null;
      let eqVal: any = null;
      const chain: any = {
        select() {
          return chain;
        },
        eq(col: string, val: any) {
          eqKey = col;
          eqVal = val;
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        async maybeSingle() {
          if (table === 'system_app_config') {
            return { data: systemConfig.get(String(eqVal)) || null, error: null };
          }
          if (table === 'user_learning_preferences') {
            return { data: userPrefs.get(String(eqVal)) || null, error: null };
          }
          if (table === 'platform_features') {
            return { data: { updated_at: '2026-12-08T00:00:00.000Z' }, error: null };
          }
          return { data: null, error: null };
        },
        async upsert(row: any) {
          if (table === 'system_app_config') {
            systemConfig.set(String(row.key), {
              key: row.key,
              value: row.value,
              is_public: Boolean(row.is_public),
              updated_at: row.updated_at || new Date().toISOString(),
            });
          } else if (table === 'user_learning_preferences') {
            userPrefs.set(String(row.user_id), {
              user_id: String(row.user_id),
              ui_settings: row.ui_settings || {},
              ui_settings_version: Number(row.ui_settings_version || 1),
              updated_at: row.updated_at || new Date().toISOString(),
            });
          }
          return { error: null };
        },
        async insert(row: any) {
          if (table === 'feature_audit_log') {
            featureAuditAttempted.push(row);
          } else if (table === 'system_config_audit_log') {
            auditRows.push(row);
          }
          return { error: null };
        },
        then(resolve: any) {
          if (table === 'system_config_audit_log') {
            return resolve({ data: auditRows, error: null });
          }
          if (table === 'feature_overrides') {
            return resolve({ data: featureOverrides, count: featureOverrides.length, error: null });
          }
          return resolve({ data: [], error: null });
        },
      };
      return chain;
    },
    _inspect: { systemConfig, userPrefs, auditRows, featureAuditAttempted, featureOverrides, updatedAuthMeta },
  };

  return admin;
}

describe('Dynamic Feature + UI Settings Sync & Interface Approval', () => {
  beforeEach(() => {
    (globalThis as any).localStorage.clear();
  });

  it('1. BackendFeatureConfigSyncService implements Draft -> Approve workflow, system_config_audit_log isolation, and stateless ETag 304', async () => {
    const admin = createFakeAdmin();
    const featureGate = createFeatureGate(() => admin);
    const service = new BackendFeatureConfigSyncService({
      featureGate,
      getSupabaseAdmin: () => admin,
    });

    const initialReq: any = { headers: { 'x-user-id': 'user-1', 'x-user-role': 'student' }, query: {} };
    const snap1 = await service.getSnapshot(initialReq);
    assert.ok(snap1.version.startsWith('cfg-'));
    assert.strictEqual(snap1.uiSettings.offlineDailyLessonLimit, 1);

    // 304 check with If-None-Match
    assert.strictEqual(
      service.isNotModified({ headers: { 'if-none-match': `"${snap1.version}"` }, query: {} }, snap1),
      true
    );

    // Save Draft (does NOT affect live snapshot yet)
    const draftState = await service.saveDraftUiSettings('admin-1', {
      offlineDailyLessonLimit: 4,
      activityLayoutMobile: 'compact_list',
    });
    assert.strictEqual(draftState.hasDraft, true);
    assert.strictEqual(draftState.published.offlineDailyLessonLimit, 1);

    const stillOldSnap = await service.getSnapshot(initialReq);
    assert.strictEqual(stillOldSnap.uiSettings.offlineDailyLessonLimit, 1);

    // Approve & Publish -> updates published ui_settings, clears draft, bumps stateless version
    const pubState = await service.approveAndPublishUiSettings('admin-1', undefined, 'اعتماد التحديث');
    assert.strictEqual(pubState.hasDraft, false);
    assert.strictEqual(pubState.published.offlineDailyLessonLimit, 4);
    assert.strictEqual(admin._inspect.featureAuditAttempted.length, 0, 'Must never write non-feature rows into feature_audit_log');
    assert.ok(
      admin._inspect.auditRows.some((r: any) => r.action === 'approved_published'),
      'Must record publish event in system_config_audit_log'
    );

    const snap2 = await service.getSnapshot(initialReq);
    assert.notStrictEqual(snap2.version, snap1.version);
    assert.strictEqual(snap2.uiSettings.offlineDailyLessonLimit, 4);
    assert.strictEqual(snap2.uiSettings.activityLayoutMobile, 'compact_list');
  });

  it('2. Per-user UI metadata rejects privileged keys and syncs compact scalar metadata without overwriting identity fields', async () => {
    const admin = createFakeAdmin();
    const featureGate = createFeatureGate(() => admin);
    const service = new BackendFeatureConfigSyncService({
      featureGate,
      getSupabaseAdmin: () => admin,
    });

    assert.strictEqual(hasForbiddenUserMetadataKeys({ role: 'super_admin' }), true);
    await assert.rejects(
      () => service.updateUserUiMetadata('user-1', { role: 'super_admin', lessonListDensity: 'detailed' }, 'user-1'),
      (err: any) => err?.statusCode === 400
    );

    await assert.rejects(
      () => service.updateUserUiMetadata('not-a-uuid', { lessonListDensity: 'detailed' }, '11111111-1111-4111-8111-111111111111'),
      (err: any) => err?.statusCode === 400
    );

    const saved = await service.updateUserUiMetadata(
      '11111111-1111-4111-8111-111111111111',
      { lessonListDensity: 'detailed', animationsMode: 'off' },
      '11111111-1111-4111-8111-111111111111'
    );
    assert.strictEqual(saved.lessonListDensity, 'detailed');
    assert.strictEqual(saved.animationsMode, 'off');
    assert.strictEqual(saved.ui_settings_version, 1);

    const authWrite = admin._inspect.updatedAuthMeta[0];
    assert.strictEqual(authWrite.user_metadata.full_name, 'طالب مجتهد');
    assert.strictEqual(authWrite.user_metadata.custom_id, 'STU-9999-1001');
    assert.strictEqual(authWrite.user_metadata.ui_v, 1);
    assert.strictEqual(authWrite.user_metadata.ui_density, 'detailed');
  });

  it('3. FrontendFeatureConfigSyncClient hydrates offline cache, honors 304, handles local sandbox preview, and saves guest/offline prefs locally', async () => {
    const storage = createMemorySyncStorage();
    let fetchCalls = 0;

    const fakeFetch: any = async (_url: string, init: any) => {
      fetchCalls++;
      if (init?.headers?.['If-None-Match'] === '"cfg-live-2"') {
        return { status: 304, ok: false, headers: { get: () => 'application/json' } };
      }
      return {
        status: 200,
        ok: true,
        headers: { get: () => 'application/json' },
        async json() {
          return {
            success: true,
            snapshot: {
              version: 'cfg-live-2',
              updatedAt: '2026-12-08T01:00:00.000Z',
              features: {
                deeptutor: { id: 'deeptutor', state: 'enabled' },
              },
              globalUiSettings: {
                ...DEFAULT_UI_SETTINGS,
                offlineDailyLessonLimit: 3,
              },
              userMetadata: { lessonListDensity: 'detailed' },
            },
          };
        },
      };
    };

    const client = new FrontendFeatureConfigSyncClient({
      storage,
      fetchFn: fakeFetch,
      getAuthToken: async () => 'tok-123',
      minIntervalMs: 0,
    });
    client.setContext({ userId: 'u-1', userRole: 'student', isGuest: false });

    const snap = await client.syncNow({ force: true });
    assert.strictEqual(snap.version, 'cfg-live-2');
    assert.strictEqual(client.getUiSettingValue('offlineDailyLessonLimit'), 3);
    assert.strictEqual(client.getUiSettingValue('lessonListDensity'), 'detailed');

    // Subsequent sync hits 304 and preserves snapshot
    const snap304 = await client.syncNow({ force: true });
    assert.strictEqual(snap304.version, 'cfg-live-2');
    assert.ok(fetchCalls >= 2);

    // Local sandbox preview overrides merged cleanly & reversible
    client.setUiSettingOverride('animationsMode', 'off');
    assert.strictEqual(client.getUiSettingValue('animationsMode'), 'off');
    client.clearUiSettingOverrides();
    assert.strictEqual(client.getUiSettingValue('animationsMode'), 'reduced');

    // Guest update saves locally with zero network calls
    const beforeGuestCalls = fetchCalls;
    client.setContext({ userId: 'guest-student-session', userRole: 'student', isGuest: true });
    const guestRes = await client.updateUserMetadata({ animationsMode: 'off' });
    assert.strictEqual(guestRes.success, true);
    assert.strictEqual(guestRes.localOnly, true);
    assert.strictEqual(fetchCalls, beforeGuestCalls);
  });

  it('4. resolveEffectiveUiSettings & unitOfflineManager honor configured daily offline limit', () => {
    const merged = resolveEffectiveUiSettings(
      {
        ...DEFAULT_UI_SETTINGS,
        roleOverrides: { student: { animationsMode: 'reduced', offlineDailyLessonLimit: 2 } },
      },
      'student',
      { lessonListDensity: 'detailed' },
      { activityLayoutMobile: 'compact_list' }
    );
    assert.strictEqual(merged.offlineDailyLessonLimit, 2);
    assert.strictEqual(merged.lessonListDensity, 'detailed');
    assert.strictEqual(merged.activityLayoutMobile, 'compact_list');

    const zeroQuota = getCourseDailyDownloadStatus('bio10p1', Date.now(), 0);
    assert.strictEqual(zeroQuota.dailyLimit, 0);
    assert.strictEqual(zeroQuota.downloadedToday, true);

    const threeQuota = getCourseDailyDownloadStatus('bio10p1', Date.now(), 3);
    assert.strictEqual(threeQuota.dailyLimit, 3);
    assert.strictEqual(threeQuota.downloadedToday, false);
  });

  it('5. Express parity (server.ts + api/index.ts), pure-TS server imports, and SuperAdmin/Settings UI wiring', () => {
    const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
    const apiIndexSrc = fs.readFileSync(path.resolve('api/index.ts'), 'utf8');
    const backendSyncSrc = fs.readFileSync(path.resolve('api/_lib/feature_config_sync.ts'), 'utf8');
    const settingsSrc = fs.readFileSync(path.resolve('src/components/Settings.tsx'), 'utf8');
    const adminTabSrc = fs.readFileSync(path.resolve('src/components/SuperAdmin/FeatureControllerTab.tsx'), 'utf8');

    assert.ok(serverSrc.includes('registerFeatureConfigSyncRoutes'), 'server.ts must register FeatureConfigSync routes');
    assert.ok(apiIndexSrc.includes('registerFeatureConfigSyncRoutes'), 'api/index.ts must register FeatureConfigSync routes');
    assert.equal(backendSyncSrc.includes('.tsx'), false, 'api/_lib/feature_config_sync.ts must only import pure .ts files');
    assert.ok(settingsSrc.includes('UserUiPreferencesCard'), 'Settings.tsx must render UserUiPreferencesCard');
    assert.ok(adminTabSrc.includes('UiApprovalControllerSection'), 'FeatureControllerTab.tsx must render UiApprovalControllerSection');
  });

  it('6. feature_overrides changes bump ETag version & UI consumers wire lessonListDensity, animationsMode, and DeepTutor header placement', async () => {
    const admin = createFakeAdmin();
    const featureGate = createFeatureGate(() => admin);
    const service = new BackendFeatureConfigSyncService({
      featureGate,
      getSupabaseAdmin: () => admin,
    });
    const req: any = { headers: { 'x-user-role': 'student' }, query: {} };
    const snapBefore = await service.getSnapshot(req);

    // Mutate feature_overrides without touching platform_features.updated_at
    admin._inspect.featureOverrides.push({ id: 'ov-1', updated_at: '2026-12-08T01:00:00.000Z' });
    const snapAfterInsert = await service.getSnapshot(req);
    assert.notStrictEqual(snapAfterInsert.version, snapBefore.version, 'feature_overrides insert must bump config version/ETag');

    admin._inspect.featureOverrides.pop();
    const snapAfterDelete = await service.getSnapshot(req);
    assert.notStrictEqual(snapAfterDelete.version, snapAfterInsert.version, 'feature_overrides delete must bump config version/ETag');

    const overviewSrc = fs.readFileSync(path.resolve('src/components/CourseOverview.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const viewerSrc = fs.readFileSync(path.resolve('src/components/CourseViewerV2.tsx'), 'utf8');
    const dockSrc = fs.readFileSync(path.resolve('src/components/DeepTutorDock.tsx'), 'utf8');

    assert.ok(overviewSrc.includes("density={lessonListDensitySetting === 'detailed'"), 'CourseOverview must pass lessonListDensity into LessonListRow');
    assert.ok(!overviewSrc.includes('void lessonListDensitySetting;'), 'CourseOverview must not discard lessonListDensitySetting');
    assert.ok(appSrc.includes('dataset.animations = animationsMode'), 'App.tsx must apply animationsMode globally');
    assert.ok(viewerSrc.includes('lms:open-mobile-deeptutor'), 'CourseViewerV2 must render mobile header launcher for header placement');
    assert.ok(dockSrc.includes("mobilePlacement === 'floating'"), 'DeepTutorDock must only show floating mobile button in floating mode');
  });
});
