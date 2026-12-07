import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_RESOLVED_FEATURES,
  FEATURES_CONFIG,
  PLATFORM_FEATURE_IDS,
} from '../src/features/core/features.config';

const ROOT = process.cwd();

describe('Feature Manager Core Governance & Documentation Policy', () => {
  it('1. Every feature module under src/features/ (excluding core) is registered in FEATURES_CONFIG and PLATFORM_FEATURE_IDS', () => {
    const featuresDir = path.join(ROOT, 'src/features');
    const subdirs = fs
      .readdirSync(featuresDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'core')
      .map((d) => d.name);

    assert.ok(subdirs.includes('student-tracking'), 'student-tracking directory must exist');
    for (const id of subdirs) {
      assert.ok(FEATURES_CONFIG[id], `Feature "${id}" must be registered in FEATURES_CONFIG`);
      assert.ok(
        (PLATFORM_FEATURE_IDS as readonly string[]).includes(id),
        `Feature "${id}" must be listed in PLATFORM_FEATURE_IDS`
      );
    }
    for (const id of Object.keys(FEATURES_CONFIG)) {
      assert.ok(
        (PLATFORM_FEATURE_IDS as readonly string[]).includes(id),
        `FEATURES_CONFIG key "${id}" must also be listed in PLATFORM_FEATURE_IDS`
      );
    }
  });

  it('2. student-tracking is marked isCore: true and all backend API entrypoints gate core/managed features', () => {
    assert.strictEqual(FEATURES_CONFIG['student-tracking']?.isCore, true);
    assert.strictEqual(DEFAULT_RESOLVED_FEATURES['student-tracking']?.isCore, true);

    const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
    const apiIndexSrc = fs.readFileSync(path.join(ROOT, 'api/index.ts'), 'utf8');
    for (const src of [serverSrc, apiIndexSrc]) {
      assert.match(src, /featureGate\.require\(['"]student-tracking['"]\)/);
      assert.match(src, /featureGate\.require\(['"]study-party['"]\)/);
      assert.match(src, /featureGate\.require\(['"]social-hub['"]\)/);
      assert.match(src, /featureGate\.require\(['"]deeptutor['"]\)/);
      assert.match(src, /\/api\/xapi\/start',\s*authenticateUser,\s*requireTracking/);
      assert.match(src, /\/api\/xapi\/score',\s*authenticateUser,\s*requireTracking/);
    }
  });

  it('3. CLAUDE.md, AGENT.md, AGENTS.md, core policy rule, skill, and guides align on mandatory core rules', () => {
    const claudeMd = fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8');
    const agentMdPath = path.join(ROOT, 'AGENT.md');
    const agentsMdPath = path.join(ROOT, 'AGENTS.md');
    const policyPath = path.join(ROOT, '.agents/rules/feature_manager_core_policy.md');
    const skillPath = path.join(ROOT, '.agents/skills/student-tracking-agent/SKILL.md');
    const modGuidePath = path.join(ROOT, 'TESTING_AND_MODIFICATION_GUIDE.md');

    assert.ok(fs.existsSync(agentMdPath), 'AGENT.md must exist at repository root');
    assert.ok(fs.existsSync(agentsMdPath), 'AGENTS.md must exist at repository root');
    assert.ok(fs.existsSync(policyPath), 'feature_manager_core_policy.md must exist');
    assert.ok(fs.existsSync(skillPath), 'student-tracking-agent SKILL.md must exist');

    const agentMd = fs.readFileSync(agentMdPath, 'utf8');
    const agentsMd = fs.readFileSync(agentsMdPath, 'utf8');
    const policyMd = fs.readFileSync(policyPath, 'utf8');
    const skillMd = fs.readFileSync(skillPath, 'utf8');
    const modGuide = fs.readFileSync(modGuidePath, 'utf8');

    for (const doc of [claudeMd, agentMd, agentsMd, policyMd, skillMd, modGuide]) {
      assert.match(doc, /Feature\s*Manager|src\/features\/core/i);
      assert.match(doc, /featureGate\.require/i);
      assert.match(doc, /StudentTrackingAgent|student-tracking/i);
    }

    for (const doc of [claudeMd, agentMd, agentsMd, skillMd]) {
      assert.match(doc, /test:tracking/i);
      assert.match(doc, /xapi/i);
      assert.match(doc, /CourseViewer/i);
    }

    const syncRulePath = path.join(ROOT, '.agents/rules/mandatory_change_tracking_and_docs.md');
    assert.ok(fs.existsSync(syncRulePath), 'mandatory_change_tracking_and_docs.md must exist');
    assert.ok(fs.existsSync(path.join(ROOT, 'PROGRESS_LOG.md')), 'PROGRESS_LOG.md must exist');
    assert.ok(fs.existsSync(path.join(ROOT, 'HANDOFF.md')), 'HANDOFF.md must exist');
    for (const doc of [claudeMd, agentMd, agentsMd]) {
      assert.match(doc, /PROGRESS_LOG\.md/);
      assert.match(doc, /HANDOFF\.md/);
    }
  });
});
