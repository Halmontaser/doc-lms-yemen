const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const agentsDir = __dirname;
const reportDir = path.join(agentsDir, 'reports');
fs.mkdirSync(reportDir, { recursive: true });
const scripts = ['01-route-coverage-agent.cjs', '02-feature-readiness-agent.cjs', '03-ux-quality-agent.cjs', '04-build-readiness-agent.cjs', '05-icon-registry-agent.cjs', '06-responsive-agent.cjs', '07-activity-completion-agent.cjs', '09-feature-implementer.cjs'];
const results = [];
for (const script of scripts) {
  const r = spawnSync(process.execPath, [path.join(agentsDir, script)], { cwd: path.join(agentsDir, '..'), encoding: 'utf8', timeout: 300000, maxBuffer: 20 * 1024 * 1024 });
  results.push({ script, status: r.status, output: (r.stdout || '').trim().slice(0, 300) });
}
const report = { generatedAt: new Date().toISOString(), results };
fs.writeFileSync(path.join(reportDir, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
