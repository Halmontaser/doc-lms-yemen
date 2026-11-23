import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const GEMINI_KEY = process.env.VITE_GEMINI_API_KEY;

async function mapBatch(lessons, sims, subject) {
  if (lessons.length === 0 || sims.length === 0) return [];
  
  const prompt = `You are an expert curriculum mapper. Map the given simulations to the given lessons based on semantic relevance (title, description, learning goals). Return a JSON array of objects with { sim_key: string, lesson_id: string }. A simulation can be mapped to multiple lessons, and a lesson can have multiple simulations. Map ONLY highly relevant simulations. If a simulation does not fit any lesson well, omit it.

Lessons:
${JSON.stringify(lessons.map(l => ({ id: l.id, title: l.title, slug: l.slug })))}

Simulations:
${JSON.stringify(sims.map(s => ({ key: s.sim_key, title: s.title, description: s.description, goals: s.learning_goals })))}

Return purely a JSON array. Do not include markdown \`\`\`json\`\`\`.`;

  console.log(`Sending ${lessons.length} lessons and ${sims.length} sims to Gemini for ${subject}...`);
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
    })
  });
  
  const json = await res.json();
  if (json.error) {
    console.error('Gemini Error:', json.error);
    return [];
  }
  
  try {
    const text = json.candidates[0].content.parts[0].text;
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : (parsed.mappings || []);
  } catch (e) {
    console.error('Failed to parse Gemini response:', e);
    return [];
  }
}

async function main() {
  const { data: lessons, error } = await supabase.from('lessons')
    .select('id, title, slug')
    .or('slug.ilike.phy%,slug.ilike.sci%');
    
  if (error || !lessons) {
    console.error('Failed to fetch lessons:', error);
    return;
  }
  
  const sims = JSON.parse(fs.readFileSync(path.join(ROOT, 'simulations-seed.json'), 'utf8'));

  const targetSlugs = ['phy10p1', 'phy11p1', 'phy12', 'sci7', 'sci8', 'sci9'];
  const targetLessons = lessons.filter(l => targetSlugs.some(prefix => (l.slug || '').startsWith(prefix)));
  
  const physLessons = targetLessons.filter(l => l.slug.startsWith('phy'));
  const sciLessons = targetLessons.filter(l => l.slug.startsWith('sci'));
  
  const physSims = sims.filter((s) => (s.subject || '').includes('physics'));
  const sciSims = sims.filter((s) => (s.subject || '').includes('earth-space') || (s.subject || '').includes('biology') || (s.subject || '').includes('chemistry') || (s.subject || '').includes('physics'));
  
  console.log('Phys lessons:', physLessons.length, 'Phys sims:', physSims.length);
  console.log('Sci lessons:', sciLessons.length, 'Sci sims:', sciSims.length);
  
  const physMappings = await mapBatch(physLessons, physSims, 'Physics');
  const sciMappings = await mapBatch(sciLessons, sciSims, 'Science');
  
  const allMappings = [...physMappings, ...sciMappings];
  
  console.log('Sample mappings:', allMappings.slice(0, 3));
  
  let sql = '-- Manual Semantic Mappings for Physics and Science\n';
  sql += 'BEGIN;\n';
  for (const m of allMappings) {
    if (m && m.lesson_id && m.sim_key) {
      sql += `INSERT INTO lesson_simulations (lesson_id, sim_key) VALUES ('${m.lesson_id}', '${m.sim_key}') ON CONFLICT DO NOTHING;\n`;
    }
  }
  sql += 'COMMIT;\n';
  
  fs.writeFileSync(path.join(ROOT, 'semantic-mappings.sql'), sql);
  console.log(`Wrote semantic-mappings.sql with ${allMappings.length} mappings.`);
}

main();
