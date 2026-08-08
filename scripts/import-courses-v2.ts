/**
 * Import courses from courseviewer JSON into LMS Supabase.
 * Usage: npx tsx scripts/import-courses-v2.ts
 */
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://okpruwomwojoshrbdewg.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rcHJ1d29td29qb3NocmJkZXdnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTE1MTEwNCwiZXhwIjoyMDkwNzI3MTA0fQ.15TCQRoPAxAfgeOvfcayTv23z7OPfCoNdyKef8zmqcQ';
const s = createClient(SUPABASE_URL, SERVICE_KEY);

async function main() {
  console.log('🔌 Fetching courses from courseviewer localhost...');

  // Fetch from courseviewer API
  const res = await fetch('http://localhost:3000/api/courses2');
  if (!res.ok) {
    console.error('❌ Failed to fetch courses API. Is courseviewer running?');
    console.error('   Start: cd D:/projects/courseviewer && npm run dev');
    process.exit(1);
  }

  const courses: any[] = await res.json();
  console.log(`📦 Got ${courses.length} courses from courseviewer`);

  // Get tenant ID (General)
  const { data: tenant } = await s.from('tenants').select('id').eq('slug', 'general').single();
  if (!tenant) { console.error('❌ General tenant not found'); process.exit(1); }
  const tenantId = tenant.id;

  let imported = 0;
  let updated = 0;
  let skipped = 0;

  for (const course of courses) {
    const slug = course.filename || course.subject_code || course.title.toLowerCase().replace(/[^a-z0-9]/g, '-');

    // Check if course exists
    const { data: existing } = await s.from('courses').select('id').eq('slug', slug).maybeSingle();

    const record = {
      title: course.title,
      slug,
      description: `${course.subject || ''} - الصف ${course.grade || ''} - ${course.part ? 'الترم ' + course.part : ''}`,
      grade: course.grade ? `Grade ${course.grade}` : null,
      subject: course.subject || null,
      img_url: course.cover_image_url || null,
      tenant_id: tenantId,
      status: 'published',
      is_published: true,
      metadata: {
        course_data_url: `/api/courses/${course.filename}`,
        subject_code: course.subject_code,
        parent_subject_code: course.parent_subject_code,
        is_master: course.is_master,
        part: course.part,
        units_count: course.units_count,
        lessons_count: course.lessons_count,
        features: course.features,
        cover_image_context: course.cover_image_context,
        htmlfolder: course.htmlfolder || course.subject_code || null,
      },
    };

    if (existing) {
      const { error } = await s.from('courses').update(record).eq('id', existing.id);
      if (error) { console.log(`  ⚠️  Update failed: ${slug} - ${error.message}`); skipped++; }
      else { console.log(`  ✅ Updated: ${course.title}`); updated++; }
    } else {
      const { error } = await s.from('courses').insert(record);
      if (error) { console.log(`  ⚠️  Insert failed: ${slug} - ${error.message}`); skipped++; }
      else { console.log(`  ✅ Created: ${course.title}`); imported++; }
    }
  }

  console.log(`\n✅ Done! Created: ${imported}, Updated: ${updated}, Skipped: ${skipped}`);
}

main().catch(err => { console.error(err.message); process.exit(1); });
