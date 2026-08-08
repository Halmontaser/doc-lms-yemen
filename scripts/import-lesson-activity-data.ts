/**
 * Import metadata_subcourse.json into Supabase lesson metadata.
 * Populates activity_data on every lesson so LessonActivityViewer renders.
 * 
 * Usage: npx tsx scripts/import-lesson-activity-data.ts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const s = createClient(SUPABASE_URL, SERVICE_KEY);

const metadataPath = path.join(PROJECT_ROOT, 'metadata_subcourse.json');
const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));

async function main() {
  // Fetch all subcourses with modules and lessons
  console.log('🔌 Fetching DB structure...');
  const { data: subs } = await s.from('sub_courses').select('id,slug,modules(id,slug,lessons(id,slug,title,order_index,metadata))');
  if (!subs) { console.log('❌ No subcourses'); return; }

  // Build lesson lookup: "subSlug/unitIdx/lessonIdx" → DB lesson
  const lessonMap = new Map<string, any>();
  for (const sc of subs) {
    const modules = sc.modules || [];
    for (let mi = 0; mi < modules.length; mi++) {
      const mod = modules[mi];
      const lessons = mod.lessons || [];
      for (let li = 0; li < lessons.length; li++) {
        const les = lessons[li];
        const key = `${sc.slug}/${mi}/${li}`;
        lessonMap.set(key, les);
        // Also by slug
        if (les.slug) lessonMap.set(`slug:${les.slug}`, les);
      }
    }
  }
  console.log(`   ${lessonMap.size} lesson entries indexed`);

  let updated = 0;
  let matched = 0;
  let unmatched = 0;

  for (const [subSlug, data] of Object.entries(metadata) as [string, any][]) {
    console.log(`\n📘 ${subSlug}: ${data.units?.length || 0} units`);

    for (let ui = 0; ui < (data.units || []).length; ui++) {
      const unit = data.units[ui];
      const lessons = unit.lessons || [];

      for (let li = 0; li < lessons.length; li++) {
        const les = unit.lessons[li];
        const key = `${subSlug}/${ui}/${li}`;
        const dbLes = lessonMap.get(key);
        // Also try by lesson_code slug
        const dbLes2 = lessonMap.get(`slug:${subSlug}${les.lesson_code}`);

        const target = dbLes || dbLes2;
        if (!target) { unmatched++; continue; }
        matched++;

        const activityData = {
          lesson_name: les.lesson_name,
          subject_name: data.subject,
          unit_name: unit.unit_name,
          subject_code: data.subject_code,
          unit_code: les.unit_code || unit.unit_code || `${subSlug}-u${ui + 1}`,
          lesson_code: les.lesson_code,
          start_page: les.start_page,
          end_page: les.end_page,
          lesson_html: les.html_path || les.lesson_html || null,
          html_file_enabled: !!les.html_path || !!les.lesson_html,
          html_view_enabled: !!les.html_path || !!les.lesson_html,
          classroomsid: les.classroomsid || null,
          classrooms: les.classrooms || [],
          content_pages: les.content_pages || [
            { page_number: les.start_page || 1, text: les.lesson_name, images: [] }
          ],
          youtube_resources: les.youtube_resources || [],
          flashcards: les.flashcards || [],
          edu_games: les.edu_games || [],
          simulation: les.simulation || null,
          practices: les.practices || [],
          questions: les.questions || [],
          challenges: les.challenges || [],
          test: les.test || null,
          generated_video: les.generated_video || null,
          slides: les.slides || [],
        };

        const metadata = { ...(target.metadata || {}), activity_data: activityData };
        const { error } = await s.from('lessons').update({ metadata }).eq('id', target.id);
        if (error) {
          if (li < 3) console.log(`  ⚠️  ${les.lesson_code}: ${error.message}`);
        } else {
          updated++;
        }
      }
    }

    console.log(`   Matched: ${matched}, Updated: ${updated}, Unmatched: ${unmatched}`);
    // Reset counters per subcourse
  }

  console.log(`\n✅ Done! Updated ${updated} lessons with activity_data`);
}

main().catch(err => { console.error(err.message); process.exit(1); });
