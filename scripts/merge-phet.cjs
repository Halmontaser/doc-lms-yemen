// Merge PhET English + Arabic metadata into one simulations seed catalog.
// Inputs:  ./phet-simulations.json (locale=en), ./phet-simulations-ar.json (locale=ar)
// Output:  ./simulations-seed.json
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const enData = JSON.parse(fs.readFileSync(path.join(ROOT, 'phet-simulations.json'), 'utf-8'));
const arData = JSON.parse(fs.readFileSync(path.join(ROOT, 'phet-simulations-ar.json'), 'utf-8'));

const BASE = 'https://phet.colorado.edu';
const GRADES = ['Elementary', 'Middle School', 'High School', 'University'];
const WANTED = ['Physics', 'Chemistry', 'Biology', 'Math & Statistics', 'Earth & Space'];
const SUBJECT_MAP = { 'Physics': 'physics', 'Chemistry': 'chemistry', 'Biology': 'biology', 'Math & Statistics': 'math', 'Earth & Space': 'earth-space' };

// Build category parent-chain resolver per dataset
function buildRootResolver(data) {
  const cats = data.categories;
  return function rootSubjectOf(catId) {
    const seen = new Set();
    let cur = cats[catId];
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (cur.parent === 1) return cur.id;
      cur = cats[cur.parent];
    }
    return null;
  };
}
const enRoot = buildRootResolver(enData);
const arRoot = buildRootResolver(arData);

// Index ar sims by name
const arSims = new Map();
for (const p of arData.projects) {
  for (const s of p.simulations || []) arSims.set(s.name, s);
}

const rows = [];
for (const proj of enData.projects) {
  for (const sim of proj.simulations || []) {
    const en = (sim.localizedSimulations || {}).en || {};
    const arSim = arSims.get(sim.name);
    const ar = (arSim && arSim.localizedSimulations && arSim.localizedSimulations.ar) || {};

    // Resolve subjects to main subjects
    const roots = new Set();
    for (const sid of sim.subjects || []) {
      const r = enRoot(sid);
      if (r) {
        const name = (enData.categories[r].strings && enData.categories[r].strings[0] && enData.categories[r].strings[0].en) || enData.categories[r].name;
        roots.add(name);
      }
    }
    const subjects = [...roots].filter(s => WANTED.includes(s));
    if (subjects.length === 0) continue; // skip non-STEM (e.g. Earth & Space only)

    const urlEn = en.runUrl ? BASE + en.runUrl : '';
    const urlAr = ar.runUrl ? BASE + ar.runUrl : urlEn.replace('_en.html', '_ar.html');

    // Single-language fields (Arabic-first, English fallback) — no parallel en/ar columns.
    rows.push({
      sim_key: 'phet:' + sim.name,
      source: 'phet',
      title: (ar.title || '').trim() || en.title || sim.name,
      description: (ar.description || '').trim() || en.description || '',
      subject: subjects.map(s => SUBJECT_MAP[s]).join(','),
      subjects_raw: subjects,
      grade_low: sim.lowGradeLevel,
      grade_high: sim.highGradeLevel,
      grade_label: `${GRADES[sim.lowGradeLevel] || sim.lowGradeLevel} → ${GRADES[sim.highGradeLevel] || sim.highGradeLevel}`,
      url: urlAr || urlEn,
      doc_url: en.teachersGuide ? BASE + en.teachersGuide : (en.simPageUrl ? BASE + en.simPageUrl : ''),
      learning_goals: (ar.learningGoals || '').trim() || en.learningGoals || '',
    });
  }
}

fs.writeFileSync(path.join(ROOT, 'simulations-seed.json'), JSON.stringify(rows, null, 2), 'utf-8');

// Summary
console.log('Seeded simulations:', rows.length);
const dist = {};
for (const r of rows) {
  for (const s of r.subjects_raw) dist[s] = (dist[s] || 0) + 1;
}
console.log('By subject (multi-counted):', JSON.stringify(dist, null, 2));
console.log('\nSample:');
for (const r of rows.slice(0, 4)) {
  console.log(`- [${r.subject}] ${r.title} | ${r.grade_label} | ${r.url}`);
}
