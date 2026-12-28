const fs = require('fs');
const path = require('path');
const appDir = path.join(__dirname, '..');

// The renderers chosen in the old web app (src/components/renderers/) mapped to new activity types.
const OLD_RENDERERS = {
  VideoPlayer: 'video',
  ClassroomViewer: 'classroom',
  PrintedPagesViewer: 'pages',
  HtmlViewer: 'html',
  ContentReader: 'contentreader',
  FlashcardDeck: 'flashcards',
  SimulationViewer: 'simulation',
  QuestionBank: 'questionbank',
  WhiteboardCanvas: 'whiteboard',
  EngyupViewer: 'engyup',
};

const mock = fs.readFileSync(path.join(appDir, 'src', 'data', 'mockCourse.ts'), 'utf8');
const icons = fs.readFileSync(path.join(appDir, 'src', 'theme', 'icons.ts'), 'utf8');
const activity = fs.readFileSync(path.join(appDir, 'src', 'screens', 'ActivityScreen.tsx'), 'utf8');
const html = fs.readFileSync(path.join(appDir, 'template-preview.html'), 'utf8');

const rows = [];
for (const [renderer, type] of Object.entries(OLD_RENDERERS)) {
  const hasData = mock.includes("type: '" + type + "'");
  const hasIcon = icons.includes(type + ':');
  const hasExpoCase = activity.includes("case '" + type + "':");
  const hasHtmlCard = html.includes("openActivity('" + type + "')");
  const hasHtmlBranch = html.includes('type === "' + type + '"');
  rows.push({ renderer, type, hasData, hasIcon, hasExpoCase, hasHtmlCard, hasHtmlBranch, complete: hasData && hasIcon && hasExpoCase && hasHtmlCard && hasHtmlBranch });
}
const missing = rows.filter((r) => !r.complete);
const report = { generatedAt: new Date().toISOString(), rows, missing, pass: missing.length === 0 };
const out = path.join(__dirname, 'reports', '07-activity-completion.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log('ACTIVITY COMPLETION', report.pass ? 'PASS' : 'FAIL', '| renderers', rows.length, '| complete', rows.filter((r) => r.complete).length, '| missing', missing.length ? missing.map((m) => m.type).join(',') : 'none');
