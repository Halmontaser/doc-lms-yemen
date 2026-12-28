const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const appDir = path.join(__dirname, '..');
const reportsDir = path.join(__dirname, 'reports');
fs.mkdirSync(reportsDir, { recursive: true });

const results = {};
function run(cmd, args, label, timeout) {
  const r = spawnSync(cmd, args, { cwd: appDir, encoding: 'utf8', timeout: timeout || 240000, maxBuffer: 30 * 1024 * 1024 });
  results[label] = { status: r.status, output: (r.stdout || '').trim().slice(0, 800) };
  return r.status === 0;
}

// 1. Run the existing agent suite (01-07) for complete internal checks
const agentsOk = run(process.execPath, [path.join(__dirname, 'run-all-agents.cjs')], 'agent-suite', 600000);

// 2. Run the Playwright visual test (HTML template behavioral test)
const visualOk = run(process.execPath, [path.join(appDir, 'visual-test.cjs')], 'visual-test', 600000);

// 3. Run TypeScript build readiness
const tscOk = run(process.execPath, [path.join(appDir, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], 'typecheck', 300000);

// 4. Compare expected platform services
const pkg = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
const deps = pkg.dependencies || {};
const requiredDeps = ['@supabase/supabase-js', 'expo-notifications', 'expo-secure-store', 'expo-device', 'react-native-webview', 'expo-file-system', '@react-native-async-storage/async-storage', 'react-native-svg'];
const missingDeps = requiredDeps.filter((d) => !deps[d]);

const requiredServices = ['authService.ts', 'dataService.ts', 'pushNotificationService.ts', 'featureService.ts', 'pointsService.ts', 'offlinePlayer.ts', 'contentUrls.ts'];
const missingServices = requiredServices.filter((s) => !fs.existsSync(path.join(appDir, 'src', 'services', s)));

const featureManifest = fs.readFileSync(path.join(appDir, 'src', 'features', 'featureManifests.ts'), 'utf8');
const readyCount = (featureManifest.match(/status: 'ready'/g) || []).length;
const stubCount = (featureManifest.match(/status: 'stub'/g) || []).length;
const missingCount = (featureManifest.match(/status: 'missing'/g) || []).length;

// 5. Compute final score
let score = 0;
score += agentsOk ? 40 : 0;
score += visualOk ? 30 : 0;
score += tscOk ? 20 : 0;
score += missingDeps.length === 0 ? 5 : 0;
score += missingServices.length === 0 ? 5 : 0;
score = Math.max(0, Math.min(100, score));

const report = {
  generatedAt: new Date().toISOString(),
  score,
  pass: score >= 90,
  results,
  missingDeps,
  missingServices,
  featureManifest: { readyCount, stubCount, missingCount },
  verdict: score >= 90 ? 'READY — the new app is professionally integrated and tested.' : 'NOT READY — fix the missing items above and re-run.',
};
const out = path.join(reportsDir, '08-full-reevaluation.json');
fs.writeFileSync(out, JSON.stringify(report, null, 2));

console.log('FULL REEVALUATION SCORE:', score + '/100');
console.log('agent-suite:', agentsOk ? 'PASS' : 'FAIL');
console.log('visual-test:', visualOk ? 'PASS' : 'FAIL');
console.log('typecheck:', tscOk ? 'PASS' : 'FAIL');
console.log('deps:', missingDeps.length ? missingDeps.join(',') : 'OK');
console.log('services:', missingServices.length ? missingServices.join(',') : 'OK');
console.log('feature manifest ready/stub/missing:', readyCount + '/' + stubCount + '/' + missingCount);
console.log(report.verdict);
