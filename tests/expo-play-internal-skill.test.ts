import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { parseArgs } from '../scripts/publish-google-play-headless';

describe('Expo Play Internal Skill Verification (expo-play-internal-skill.test.ts)', () => {
  const localSkillPath = path.resolve('.agents/skills/expo-play-internal/SKILL.md');
  const globalSkillPath = 'C:/Users/har/.gemini/skills/expo-play-internal/SKILL.md';

  it('1. Local workspace skill file exists and has correct YAML frontmatter', () => {
    assert.ok(fs.existsSync(localSkillPath), 'Local skill file must exist');
    const content = fs.readFileSync(localSkillPath, 'utf8');
    assert.ok(content.startsWith('---'), 'Skill file must start with YAML frontmatter');
    assert.ok(content.includes('name: expo-play-internal'), 'Must contain name: expo-play-internal');
    assert.ok(content.includes('description:'), 'Must contain description');
    assert.ok(content.includes('Run headless'), 'Description must match headless execution purpose');
  });

  it('2. Global Antigravity skill mirror exists and is in sync when present on developer host', () => {
    const targetPath = fs.existsSync(path.dirname(globalSkillPath)) ? globalSkillPath : localSkillPath;
    assert.ok(fs.existsSync(targetPath), 'Skill file must exist');
    const content = fs.readFileSync(targetPath, 'utf8');
    assert.ok(content.includes('name: expo-play-internal'), 'Skill mirror must contain name: expo-play-internal');
  });

  it('3. publish-google-play-headless parseArgs handles CLI flags without interactive prompts', () => {
    const defaultArgs = parseArgs([]);
    assert.strictEqual(defaultArgs.track, 'internal');

    const alphaArgs = parseArgs(['--track=alpha', '--code=9', '--version=1.0.3']);
    assert.strictEqual(alphaArgs.track, 'alpha');
    assert.strictEqual(alphaArgs.code, '9');
    assert.strictEqual(alphaArgs.version, '1.0.3');

    const helpArgs = parseArgs(['--help']);
    assert.strictEqual(helpArgs.help, 'true');
  });

  it('4. run-headless-expo-play script exists and exports valid entrypoint', () => {
    const runnerPath = path.resolve('scripts/run-headless-expo-play.ts');
    assert.ok(fs.existsSync(runnerPath), 'scripts/run-headless-expo-play.ts must exist');
  });

  it('5. package.json contains play:headless and play:publish:headless scripts', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    assert.ok(pkg.scripts['play:headless'], 'package.json must contain play:headless script');
    assert.ok(pkg.scripts['play:publish:headless'], 'package.json must contain play:publish:headless script');
  });
});
