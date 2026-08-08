import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envFile = fs.readFileSync('.env', 'utf8');
const envVars = {};
envFile.split('\n').forEach(line => {
  const [key, ...rest] = line.split('=');
  if (key && rest.length > 0) envVars[key.trim()] = rest.join('=').trim().replace(/^["']|["']$/g, '');
});

const supabaseKey = envVars.SUPABASE_SERVICE_ROLE_KEY || envVars.VITE_SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(envVars.VITE_SUPABASE_URL, supabaseKey);

async function testApi() {
  const { data: c } = await supabase.from('courses').select('*').eq('slug', 'phy12p1').single();
  if (!c) {
    console.log("Course phy12p1 not found");
    return;
  }
  const { data: mods } = await supabase.from('modules').select('*, lessons(*)').eq('course_id', c.id);
  
  if (mods && mods.length > 0) {
    const firstLesson = mods[0].lessons[0];
    console.log("videos:", firstLesson.metadata.youtube_resources?.length);
    console.log("flashcards:", firstLesson.metadata.flashcards?.length);
  }
}
testApi();
