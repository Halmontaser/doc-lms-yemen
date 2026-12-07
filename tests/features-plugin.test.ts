// Setup window & localStorage mock for Node test environment before imports
const mockStorage: Record<string, string> = {};
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => mockStorage[key] !== undefined ? mockStorage[key] : null,
    setItem: (key: string, val: string) => { mockStorage[key] = String(val); },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};

import test from 'node:test';
import assert from 'node:assert';
import express from 'express';
import { 
  isFeatureEnabled, 
  setFeatureEnabled, 
  FEATURES_CONFIG,
  PLATFORM_FEATURE_IDS,
  DEFAULT_RESOLVED_FEATURES,
  subscribeToFeatureChanges,
  registerFeatureManifest,
  getAllFeatures,
  getFeatureManifest
} from '../src/features/core';
import { studyPartyManifest, registerStudyPartyRoutes } from '../src/features/study-party';
import { socialHubManifest, registerSocialHubRoutes } from '../src/features/social-hub';

test('Feature Core: Default configurations are correctly registered', () => {
  assert.ok(FEATURES_CONFIG['study-party'], 'study-party should exist in FEATURES_CONFIG');
  assert.strictEqual(FEATURES_CONFIG['study-party'].id, 'study-party');
  assert.strictEqual(FEATURES_CONFIG['study-party'].defaultEnabled, true);

  assert.ok(FEATURES_CONFIG['social-hub'], 'social-hub should exist in FEATURES_CONFIG');
  assert.strictEqual(FEATURES_CONFIG['social-hub'].id, 'social-hub');
  assert.strictEqual(FEATURES_CONFIG['social-hub'].defaultEnabled, true);
});

test('Feature Core: Manifest registry functions properly', () => {
  registerFeatureManifest(studyPartyManifest);
  registerFeatureManifest(socialHubManifest);

  const sp = getFeatureManifest('study-party');
  assert.ok(sp, 'Study party manifest registered');
  assert.strictEqual(sp?.id, 'study-party');

  const sh = getFeatureManifest('social-hub');
  assert.ok(sh, 'Social hub manifest registered');
  assert.strictEqual(sh?.id, 'social-hub');

  const all = getAllFeatures();
  assert.strictEqual(all.length >= 2, true);
});

test('Feature Core: setFeatureEnabled toggles state and notifies subscribers', () => {
  let changeCount = 0;
  let lastChangedFeature: string | null = null;
  let lastEnabledState: boolean | null = null;

  const unsubscribe = subscribeToFeatureChanges((featureId, enabled) => {
    changeCount++;
    lastChangedFeature = featureId;
    lastEnabledState = enabled;
  });

  // 1. Disable study-party
  setFeatureEnabled('study-party', false);
  assert.strictEqual(isFeatureEnabled('study-party'), false);
  assert.strictEqual(lastChangedFeature, 'study-party');
  assert.strictEqual(lastEnabledState, false);
  assert.strictEqual(changeCount, 1);

  // 2. Enable study-party back
  setFeatureEnabled('study-party', true);
  assert.strictEqual(isFeatureEnabled('study-party'), true);
  assert.strictEqual(lastChangedFeature, 'study-party');
  assert.strictEqual(lastEnabledState, true);
  assert.strictEqual(changeCount, 2);

  unsubscribe();
});

test('Study Party Manifest: contains valid metadata and routes', () => {
  assert.strictEqual(studyPartyManifest.id, 'study-party');
  assert.strictEqual(studyPartyManifest.routes[0], '/study-party');
  assert.strictEqual(studyPartyManifest.apiBase, '/api/meet');
});

test('Social Hub Manifest: contains valid metadata and routes', () => {
  assert.strictEqual(socialHubManifest.id, 'social-hub');
  assert.strictEqual(socialHubManifest.routes[0], '/social');
  assert.strictEqual(socialHubManifest.category, 'social');
});

test('Backend API: Study Party endpoint behaves according to feature toggle', async () => {
  const app = express();
  app.use(express.json());
  registerStudyPartyRoutes(app);

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://localhost:${port}`;

  try {
    // 1. When feature is disabled:
    setFeatureEnabled('study-party', false);
    const disabledRes = await fetch(`${baseUrl}/api/meet/create-space`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.strictEqual(disabledRes.status, 503);
    const disabledData = await disabledRes.json();
    assert.strictEqual(disabledData.code, 'FEATURE_DISABLED');

    // 2. When feature is enabled (fallback offline/local space when no service credentials):
    setFeatureEnabled('study-party', true);
    const enabledRes = await fetch(`${baseUrl}/api/meet/create-space`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.strictEqual(enabledRes.status, 200);
    const enabledData = await enabledRes.json();
    assert.ok(enabledData.meetingCode, 'Expected meetingCode in response');
    assert.ok(enabledData.meetingUri, 'Expected meetingUri in response');
  } finally {
    server.close();
  }
});

test('Backend API: Social Hub endpoint behaves according to feature toggle', async () => {
  const app = express();
  app.use(express.json());
  registerSocialHubRoutes(app);

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://localhost:${port}`;

  try {
    // 1. When feature is disabled:
    setFeatureEnabled('social-hub', false);
    const disabledRes = await fetch(`${baseUrl}/api/social/status`);
    assert.strictEqual(disabledRes.status, 503);
    const disabledData = await disabledRes.json();
    assert.strictEqual(disabledData.code, 'FEATURE_DISABLED');

    // 2. When feature is enabled:
    setFeatureEnabled('social-hub', true);
    const enabledRes = await fetch(`${baseUrl}/api/social/status`);
    assert.strictEqual(enabledRes.status, 200);
    const enabledData = await enabledRes.json();
    assert.strictEqual(enabledData.status, 'active');
    assert.strictEqual(enabledData.feature, 'social-hub');
  } finally {
    server.close();
  }
});

test('Backward Compatibility Proxies: components can be imported from legacy paths', async () => {
  const legacyStudyParty = await import('../src/components/StudyParty');
  const featureStudyParty = await import('../src/features/study-party');
  assert.strictEqual(legacyStudyParty.StudyParty, featureStudyParty.StudyParty);

  const legacySocialHub = await import('../src/components/SocialHub');
  const featureSocialHub = await import('../src/features/social-hub');
  assert.strictEqual(legacySocialHub.SocialHub, featureSocialHub.SocialHub);
});

test('Feature Core: student-tracking is registered as core analytics feature in Feature Manager', async () => {
  const cfg = FEATURES_CONFIG['student-tracking'];
  assert.ok(cfg, 'student-tracking must be registered in FEATURES_CONFIG');
  assert.strictEqual(cfg.isCore, true);
  assert.strictEqual(cfg.defaultEnabled, true);
  assert.strictEqual(cfg.category, 'analytics');
  assert.ok(
    (PLATFORM_FEATURE_IDS as readonly string[]).includes('student-tracking'),
    'student-tracking must be included in PLATFORM_FEATURE_IDS'
  );
  assert.strictEqual(DEFAULT_RESOLVED_FEATURES['student-tracking']?.isCore, true);
  assert.strictEqual(DEFAULT_RESOLVED_FEATURES['student-tracking']?.state, 'enabled');

  const mod = await import('../src/features/student-tracking/manifest');
  assert.ok(mod.StudentTrackingManifest, 'StudentTrackingManifest must be exported');
  assert.strictEqual(mod.StudentTrackingManifest.id, 'student-tracking');
  assert.strictEqual(mod.StudentTrackingManifest.category, 'analytics');
  registerFeatureManifest(mod.StudentTrackingManifest);
  assert.strictEqual(getFeatureManifest('student-tracking')?.id, 'student-tracking');
});
