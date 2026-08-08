/**
 * Batch update lesson metadata with activity_data using REST API (fast).
 * Usage: npx tsx scripts/batch-activity-data.ts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';

const headers = { 'Content-Type': 'application/json', 'apikey': KEY, 'Authorization': `Bearer ${KEY}`, 'Prefer': 'return=minimal' };

const metadata = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'metadata_subcourse.json'), 'utf-8'));

async function patchLesson(id: string, metadata: any) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/lessons?id=eq.${id}`, { method: 'PATCH', headers, body: JSON.stringify({ metadata }) });
  return res.ok;
}

async function main() {
  // Fetch all lessons with their module→subcourse hierarchy
  console.log('🔌 Fetching lessons...');
  const allLessons: any[] = [];
  for (let offset = 0; offset < 6000; offset += 1000) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/lessons?select=id,slug,title,order_index,module_id,modules(sub_course_id,sub_courses(slug))&limit=1000&offset=${offset}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    const data = await res.json();
    if (!data || data.length === 0) break;
    allLessons.push(...data);
  }
  console.log(`   ${allLessons.length} lessons fetched`);

  // Build lookup: subSlug → [{moduleIdx, lessonIdx, lessonId}]
  const bySubSlug = new Map<string, Map<string, { id: string; mi: number; li: number }>>();
  for (const les of allLessons) {
    const scSlug = les.modules?.sub_courses?.slug;
    if (!scSlug) continue;
    if (!bySubSlug.has(scSlug)) bySubSlug.set(scSlug, new Map());
    // Use module order_index as unit number approximation
    // Build key from lesson slug pattern
    const key = les.slug || '';
    bySubSlug.get(scSlug)!.set(key, { id: les.id, mi: 0, li: les.order_index });
  }

  // Prepare all updates
  const updates: { id: string; metadata: any }[] = [];
  let matched = 0, unmatched = 0;

  for (const [subSlug, data] of Object.entries(metadata) as [string, any][]) {
    const units = data.units || [];
    for (let ui = 0; ui < units.length; ui++) {
      const lessons = units[ui].lessons || [];
      for (let li = 0; li < lessons.length; li++) {
        const les = lessons[li];
        // Try multiple slug patterns
        const slugPatterns = [
          `${subSlug}${les.lesson_code}`,
          `${subSlug}u${ui+1}l${li+1}`,
          `${subSlug}_${les.lesson_code}`,
        ];

        let found: any = null;
        for (const dbLes of allLessons) {
          if (!dbLes.slug) continue;
          for (const pat of slugPatterns) {
            if (dbLes.slug === pat) { found = dbLes; break; }
          }
          if (found) break;
        }

        if (!found) { unmatched++; continue; }
        matched++;

        const unit = units[ui];
        updates.push({
          id: found.id,
          metadata: {
            activity_data: {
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
              content_pages: les.content_pages || [{ page_number: les.start_page || 1, text: les.lesson_name, images: [] }],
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
            }
          }
        });
      }
    }
  }

  console.log(`📊 Matched: ${matched}, Unmatched: ${unmatched}`);
  console.log(`📝 Updating ${updates.length} lessons in batches of 10...`);

  let done = 0;
  for (let i = 0; i < updates.length; i += 10) {
    const batch = updates.slice(i, i + 10);
    const results = await Promise.all(batch.map(u => patchLesson(u.id, u.metadata)));
    done += results.filter(Boolean).length;
    if (i % 100 === 0) console.log(`   ${done}/${updates.length}`);
  }

  console.log(`\n✅ Updated ${done}/${updates.length} lessons`);
}

main().catch(err => console.error(err.message));
