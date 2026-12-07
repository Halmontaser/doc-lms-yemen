import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import {
  calculateCountdownStatus,
  buildProductionQuestionnaire,
  parseReadinessArgs,
} from '../scripts/play-production-readiness';
import { parseArgs } from '../scripts/publish-google-play-headless';

describe('Google Play Production Readiness & Headless Release Automation', () => {
  it('1. Enforces 12-tester minimum and 14-day continuous gate plus 20-tester safety buffer', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    const sixteenDaysAgo = '2026-11-12T10:00:00Z';
    const tenDaysAgo = '2026-11-19T10:00:00Z';

    // Under 12 active testers fails gate even after 16 days
    const lowTesters = Array.from({ length: 11 }, (_, i) => ({
      status: i === 0 ? 'active' : 'opted_in',
      enrolled_at: sixteenDaysAgo,
    }));
    const resLow = calculateCountdownStatus(lowTesters, sixteenDaysAgo, now);
    assert.strictEqual(resLow.activeCount, 11);
    assert.strictEqual(resLow.readyForProductionApply, false);
    assert.strictEqual(resLow.bufferHealthy, false);

    // 14 testers for 10 days -> still blocked (< 14 days)
    const earlyCohort = Array.from({ length: 14 }, () => ({
      status: 'opted_in',
      enrolled_at: tenDaysAgo,
    }));
    const resEarly = calculateCountdownStatus(earlyCohort, tenDaysAgo, now);
    assert.strictEqual(resEarly.daysElapsed, 10);
    assert.strictEqual(resEarly.daysRemaining, 4);
    assert.strictEqual(resEarly.readyForProductionApply, false);

    // 14 testers for 16 days -> minimum gate passes, buffer warning remains
    const minPassing = Array.from({ length: 14 }, () => ({
      status: 'opted_in',
      enrolled_at: sixteenDaysAgo,
    }));
    const resMinPass = calculateCountdownStatus(minPassing, sixteenDaysAgo, now);
    assert.strictEqual(resMinPass.readyForProductionApply, true);
    assert.strictEqual(resMinPass.bufferHealthy, false);

    // 22 active + 2 dropped testers for 16 days -> drops excluded, bufferHealthy true
    const healthyCohort = [
      ...Array.from({ length: 22 }, () => ({ status: 'active', enrolled_at: sixteenDaysAgo })),
      { status: 'dropped', enrolled_at: sixteenDaysAgo },
      { status: 'dropped', enrolled_at: sixteenDaysAgo },
    ];
    const resHealthy = calculateCountdownStatus(healthyCohort, sixteenDaysAgo, now);
    assert.strictEqual(resHealthy.activeCount, 22);
    assert.strictEqual(resHealthy.bufferHealthy, true);
    assert.strictEqual(resHealthy.readyForProductionApply, true);
  });

  it('2. Generates Play Console Q1/Q2/Q3 Production Application text grounded in real metrics', () => {
    const answers = buildProductionQuestionnaire({
      packageName: 'com.lmsyemen.expo',
      versionName: '1.0.5',
      versionCode: '11',
      activeTestersCount: 23,
      daysElapsed: 15,
      resolvedFeedbackCount: 6,
      feedbackSamples: ['Fast offline lesson access on 3G', 'Improved RTL Arabic quiz contrast'],
    });

    assert.ok(answers.q1.includes('23'), 'Q1 must cite live tester count');
    assert.ok(answers.q1.includes('15'), 'Q1 must cite live elapsed days');
    assert.ok(answers.q2.includes('1.0.5'), 'Q2 must reference app version');
    assert.ok(answers.q3.includes('versionCode 11'), 'Q3 must reference versionCode');
  });

  it('3. parseArgs supports promotion, AAB binary path, rollout fraction, and legacy flags', () => {
    const parsed = parseArgs([
      '--track=production',
      '--promote-from=alpha',
      '--aab=release/app-release.aab',
      '--rollout=0.25',
      '--code=11',
      '--version=1.0.5',
    ]);

    assert.strictEqual(parsed.track, 'production');
    assert.strictEqual(parsed.promoteFrom, 'alpha');
    assert.strictEqual(parsed.aab, 'release/app-release.aab');
    assert.strictEqual(parsed.rollout, '0.25');
    assert.strictEqual(parsed.code, '11');
    assert.strictEqual(parsed.version, '1.0.5');
  });

  it('4. parseReadinessArgs supports --dry-run, --json, and --out flags cleanly', () => {
    const opts = parseReadinessArgs(['--dry-run', '--json', '--out=report.md']);
    assert.strictEqual(opts.dryRun, true);
    assert.strictEqual(opts.json, true);
    assert.strictEqual(opts.out, 'report.md');
  });

  it('5. isNewerSemver handles standard, equal, downgrade, multi-digit, and invalid versions', async () => {
    const versionMod: any = await import('../lms-yemen-expo/services/versionUtils');
    const fn = versionMod.isNewerSemver ?? versionMod.default?.isNewerSemver;
    const versionName = versionMod.APP_VERSION_NAME ?? versionMod.default?.APP_VERSION_NAME;
    const expectedVersion = JSON.parse(
      fs.readFileSync(path.resolve('lms-yemen-expo/app.json'), 'utf8')
    ).expo.version;
    assert.strictEqual(versionName, expectedVersion);
    assert.strictEqual(typeof fn, 'function');
    assert.strictEqual(fn('1.0.5', '1.0.6'), true);
    assert.strictEqual(fn('1.0.5', '1.0.10'), true);
    assert.strictEqual(fn('1.0.9', '1.1.0'), true);
    assert.strictEqual(fn('1.0.5', '1.0.5'), false);
    assert.strictEqual(fn('1.0.5', '1.0.0'), false);
    assert.strictEqual(fn('1.0.5', 'invalid'), false);
    assert.strictEqual(fn('1.0.5', 'v1.0.6'), true);
  });
});
