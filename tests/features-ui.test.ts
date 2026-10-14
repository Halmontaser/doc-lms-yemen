// Setup window & DOM mock for Node environment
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
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { FeatureGuard } from '../src/features/core/FeatureGuard';
import { setFeatureEnabled } from '../src/features/core/featureManager';
import { StudyParty } from '../src/features/study-party';
import { SocialHub } from '../src/features/social-hub';
import { LobbyView } from '../src/features/study-party/components/LobbyView';

test('UI: FeatureGuard renders children when feature is enabled', () => {
  setFeatureEnabled('study-party', true);

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'study-party' },
        React.createElement('div', { id: 'study-party-content' }, 'Study Party Active')
      )
    )
  );

  assert.ok(markup.includes('study-party-content'), 'Children should be rendered');
  assert.ok(markup.includes('Study Party Active'), 'Inner text should be present');
});

test('UI: FeatureGuard renders Arabic disabled notice and fallback button when feature is disabled', () => {
  setFeatureEnabled('study-party', false);

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'study-party' },
        React.createElement('div', { id: 'study-party-content' }, 'Study Party Active')
      )
    )
  );

  assert.strictEqual(markup.includes('study-party-content'), false, 'Children should NOT be rendered');
  assert.ok(markup.includes('غير مفع'), 'Should render Arabic disabled notice');
  assert.ok(markup.includes('لوحة التحكم الرئيسية'), 'Should render dashboard button');
});

test('UI: FeatureGuard supports custom fallback when disabled', () => {
  setFeatureEnabled('social-hub', false);

  const customFallback = React.createElement('div', { id: 'custom-disabled' }, 'Social Hub Disabled Custom');

  const markup = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(
        FeatureGuard,
        { feature: 'social-hub', fallback: customFallback },
        React.createElement('div', { id: 'social-hub-content' }, 'Social Hub Active')
      )
    )
  );

  assert.strictEqual(markup.includes('social-hub-content'), false);
  assert.ok(markup.includes('Social Hub Disabled Custom'), 'Custom fallback rendered');
});

test('UI: LobbyView renders mobile responsive elements without crashing', () => {
  const markup = renderToStaticMarkup(
    React.createElement(LobbyView, {
      isCreatingMeet: false,
      onStartMeet: () => {},
      networkProfile: '2g_voice',
      setNetworkProfile: () => {},
      customMeetInput: '',
      setCustomMeetInput: () => {},
      onJoinCustomMeet: () => {},
      peers: [
        { id: 'peer-1', name: 'أحمد', status: 'active', score: 120, isMuted: false, isVideoOn: false }
      ],
      onStartBattle: () => {}
    })
  );

  assert.ok(markup.includes('غرفة صوتية فائقة الخفة'), 'LobbyView rendered Native Voice Room button');
  assert.ok(markup.includes('محرك تحسين الاتصال'), 'LobbyView rendered network speed optimizer');
  assert.ok(markup.includes('أحمد'), 'LobbyView rendered peer card');
});
