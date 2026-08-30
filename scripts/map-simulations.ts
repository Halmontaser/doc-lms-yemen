import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SUBJECT_MAP: any = {
  Physics: 'physics',
  Chemistry: 'chemistry',
  Biology: 'biology',
  'Math & Statistics': 'math',
  'Earth & Space': 'earth-space'
};

const SCIENCE_SUBJECTS = ['physics', 'chemistry', 'biology', 'earth-space'];

function tokens(s: string) {
  return new Set((s || '').replace(/[^\u0600-\u06FF\w\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
}

function overlap(s1: Set<string>, s2: Set<string>) {
  let i = 0;
  for (const w of s1) if (s2.has(w)) i++;
  return i;
}

function subjectMatches(simSubjects: string[], lessonSubject: string) {
  if (!lessonSubject) return false;
  if (lessonSubject.startsWith('sci') && SCIENCE_SUBJECTS.some(s => simSubjects.includes(s))) return true;
  if (lessonSubject === 'bioearth' && (simSubjects.includes('biology') || simSubjects.includes('earth-space'))) return true;
  return simSubjects.some(s => lessonSubject.startsWith(s.substring(0, 3)));
}

async function main() {
  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  
  const { data: lessons, error } = await supabase.from('lessons').select('id, title, slug');
  if (error || !lessons) throw new Error('Failed to fetch lessons: ' + error?.message);
  
  const lessonInfo = lessons.map(l => ({
    id: l.id,
    subject: l.slug?.split('_')[0] || '', // Extract subject_code from slug (e.g. sci8p1_c1_l1)
    tokens: tokens((l.title || ''))
  }));
  
  const sims = JSON.parse(fs.readFileSync(path.join(ROOT, 'simulations-seed.json'), 'utf8'));
  let sql = '-- Generated Simulations Seed & Mappings\n\n';
  
  for (const s of sims) {
    const title = (s.title || '').replace(/'/g, "''");
    const desc = (s.description || '').replace(/'/g, "''");
    const lg = (s.learning_goals || '').replace(/'/g, "''");
    
    sql += `INSERT INTO simulations (sim_key, source, title, description, subject, grade_low, grade_high, url, doc_url, learning_goals) ` +
           `VALUES ('${s.sim_key.replace(/'/g, "''")}', '${s.source}', '${title}', '${desc}', '${s.subject}', ${s.grade_low}, ${s.grade_high}, '${s.url}', '${(s.doc_url || '')}', '${lg}') ` +
           `ON CONFLICT (sim_key) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, subject = EXCLUDED.subject, url = EXCLUDED.url;\n`;
  }
  
  const links: any[] = [];
  const simByKey = new Map(sims.map((s: any) => [s.sim_key, s]));
  
  for (const sim of sims) {
    const subjects = (sim.subjects_raw || []).map((s: string) => SUBJECT_MAP[s]).filter(Boolean);
    if (subjects.length === 0) continue;
    
    const simTok = tokens((sim.title || '') + ' ' + (sim.learning_goals || ''));
    
    for (const l of lessonInfo) {
      if (!subjectMatches(subjects, l.subject)) continue;
      const o = overlap(simTok, l.tokens);
      if (o >= 1) links.push({ sim_key: sim.sim_key, lesson_id: l.id });
    }
  }
  
  const seen = new Set();
  const unique = links.filter(x => {
    const k = `${x.sim_key}:${x.lesson_id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  
  for (const x of unique) {
    sql += `INSERT INTO lesson_simulations (lesson_id, simulation_id) SELECT '${x.lesson_id}', id FROM simulations WHERE sim_key='${x.sim_key}' ON CONFLICT DO NOTHING;\n`;
    
    const sim = simByKey.get(x.sim_key) as any;
    const title = (sim.title || 'Interactive Simulation').replace(/'/g, "''");
    const jsonData = JSON.stringify({
      simulation_id: undefined, // Will be filled dynamically by DB in reality if it was real, but this is json data
      sim_key: sim.sim_key,
      source: sim.source,
      url: sim.url,
      title: sim.title,
      description: sim.description,
      doc_url: sim.doc_url,
      learning_goals: sim.learning_goals
    }).replace(/'/g, "''");
    
    sql += `INSERT INTO activities (type_id, title, data, parent_type, parent_id, order_index, is_published) ` +
           `SELECT id, '${title}', '${jsonData}'::jsonb, 'lesson', '${x.lesson_id}', 0, true ` +
           `FROM activity_types WHERE name = 'external_simulator';\n`;
  }
  
  fs.writeFileSync(path.join(ROOT, 'supabase/seed_simulations_mappings.sql'), sql);
  console.log(`Generated supabase/seed_simulations_mappings.sql! (${unique.length} mappings)`);
}

main().catch(console.error);
