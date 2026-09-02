import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SUBJECT_MAP: Record<string, string> = {
  'Physics': 'physics',
  'Chemistry': 'chemistry',
  'Biology': 'biology',
  'Math & Statistics': 'math',
  'Earth & Space': 'earth-space'
};

const SCIENCE_SUBJECTS = ['physics', 'chemistry', 'biology', 'earth-space'];

const STOP_WORDS = new Set([
  'مقدمة', 'اساسيات', 'مبادئ', 'تطبيقات', 'قانون', 'خواص', 'مفهوم', 'مفاهيم', 
  'نماذج', 'نموذج', 'انواع', 'كيف', 'ندرس', 'تمثيل', 'خصائص', 'استخدام', 
  'علم', 'عام', 'اهمية', 'طرق', 'طريقة', 'حساب', 'مراجعة', 'تقويم', 'ملخص',
  'بناء', 'انشاء', 'تكوين', 'النموذج', 'عمليات', 'نظام', 'اكتشاف', 'نظرة', 'مستكشف'
]);

function tokens(s: string) {
  return new Set((s || '')
    .replace(/[^\u0600-\u06FF\w\s]/g, ' ')
    .split(/\s+/)
    .map(w => {
      let stem = w;
      if (stem.startsWith('وال')) stem = stem.substring(3);
      else if (stem.startsWith('ال')) stem = stem.substring(2);
      else if (stem.startsWith('و') && stem.length > 3) stem = stem.substring(1);
      
      if (stem.endsWith('ية')) stem = stem.substring(0, stem.length - 2);
      else if (stem.endsWith('ات')) stem = stem.substring(0, stem.length - 2);
      else if (stem.endsWith('ة')) stem = stem.substring(0, stem.length - 1);
      
      return stem;
    })
    .filter(w => w.length > 2 && !STOP_WORDS.has(w)));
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
  if (lessonSubject.startsWith('chm') && simSubjects.includes('chemistry')) return true;
  return simSubjects.some(s => lessonSubject.startsWith(s.substring(0, 3)));
}

async function getAllLessons(supabase) {
  let all = [];
  let page = 0;
  while (true) {
    const { data, error } = await supabase.from('lessons')
      .select('id, title, slug')
      .range(page * 1000, (page + 1) * 1000 - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all = all.concat(data);
    page++;
  }
  return all;
}

async function main() {
  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  
  const lessons = await getAllLessons(supabase);
  console.log(`Fetched ${lessons.length} lessons in total.`);
  
  const lessonInfo = lessons.map(l => ({
    id: l.id,
    subject: l.slug?.split('_')[0] || '',
    tokens: tokens((l.title || ''))
  }));
  
  const simsSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'simulations-seed.json'), 'utf8'));
  
  // 1. Fetch DB simulations to get their IDs
  const { data: dbSims, error: simErr } = await supabase.from('simulations').select('id, sim_key');
  if (simErr) throw simErr;
  
  const simKeyToId = new Map(dbSims.map(s => [s.sim_key, s.id]));
  
  const links: any[] = [];
  
  for (const sim of simsSeed) {
    const subjects = (sim.subjects_raw || []).map((s: string) => SUBJECT_MAP[s]).filter(Boolean);
    if (subjects.length === 0) continue;
    
    const simTok = tokens((sim.title || '') + ' ' + (sim.learning_goals || ''));
    
    for (const l of lessonInfo) {
      if (!subjectMatches(subjects, l.subject)) continue;
      
      const o = overlap(simTok, l.tokens);
      if (o >= 1) {
        const simulation_id = simKeyToId.get(sim.sim_key);
        if (simulation_id) {
          links.push({ simulation_id, lesson_id: l.id });
        }
      }
    }
  }
  
  const seen = new Set();
  const insertData = [];

  for (const { simulation_id, lesson_id } of links) {
    const key = `${lesson_id}:${simulation_id}`;
    if (!seen.has(key)) {
      seen.add(key);
      insertData.push({ lesson_id, simulation_id, order_index: 0 });
    }
  }
  
  console.log(`Upserting ${insertData.length} mappings into DB in batches...`);
  for (let i = 0; i < insertData.length; i += 100) {
    const batch = insertData.slice(i, i + 100);
    // lesson_simulations has a unique constraint on lesson_id and simulation_id
    const { error } = await supabase.from('lesson_simulations').upsert(batch, { onConflict: 'lesson_id,simulation_id', ignoreDuplicates: true });
    if (error) console.error(`Error upserting batch ${i}:`, error.message);
  }
  
  console.log(`Migration complete! Successfully mapped ${insertData.length} simulation attachments.`);
}

main().catch(console.error);
