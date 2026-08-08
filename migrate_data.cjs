require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const JSON_DIR = 'E:/Books/schoolpook/OCR-Deployment/input/1th/workflow/output';
const CSV_PATH = 'D:/projects/courseviewer/courses_data.csv';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env file.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

function parseCSV(csvText) {
  const lines = csvText.split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  const result = {};
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    let row = [];
    let insideQuote = false;
    let currentWord = '';
    for (let char of lines[i]) {
      if (char === '"') insideQuote = !insideQuote;
      else if (char === ',' && !insideQuote) { row.push(currentWord); currentWord = ''; }
      else currentWord += char;
    }
    row.push(currentWord);
    let obj = {};
    headers.forEach((h, idx) => { obj[h] = row[idx] ? row[idx].trim() : null; });
    if (obj['Filename']) result[obj['Filename']] = obj;
  }
  return result;
}

async function runMigration() {
  console.log(`Starting flat migration from ${JSON_DIR}...`);

  let { data: tenants } = await supabase.from('tenants').select('id').limit(1);
  let defaultTenantId = tenants?.[0]?.id;
  
  if (!defaultTenantId) {
    const { data: newTenant } = await supabase.from('tenants').insert({ name: 'Default Tenant', domain: 'default' }).select('id').single();
    defaultTenantId = newTenant?.id;
  }

  const files = fs.readdirSync(JSON_DIR).filter(f => f.endsWith('_final.json'));
  console.log(`Found ${files.length} course files to migrate.`);

  let csvData = {};
  if (fs.existsSync(CSV_PATH)) {
    console.log(`Loading extra metadata from ${CSV_PATH}...`);
    csvData = parseCSV(fs.readFileSync(CSV_PATH, 'utf8'));
  }

  for (const file of files) {
    console.log(`\n--- Processing ${file} ---`);
    const filePath = path.join(JSON_DIR, file);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const courseSlug = file.replace('_final.json', '');

    // 1. Upsert Course (Directly mapping 1 file = 1 course)
    const csvRow = csvData[file] || {};
    
    // Construct cover image fully resolving R2 path if it's just a filename
    let coverImage = csvRow['Cover Image URL'];
    if (coverImage && !coverImage.startsWith('http')) {
      const parentCode = csvRow['Parent Subject Code'] || csvRow['Subject Code'] || courseSlug;
      // Reconstruct R2 URL if needed (legacy behavior)
      coverImage = `https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/${parentCode}/${coverImage}`;
    }

    const coursePayload = {
      slug: courseSlug,
      title: data.title || data.subject || courseSlug,
      subject: data.subject || '',
      status: 'published',
      tenant_id: defaultTenantId,
      metadata: {
        subject_code: data.subject_code,
        parent_subject_code: data.parent_subject_code || csvRow['Parent Subject Code'],
        features: data.features || {},
        grade: data.grade || csvRow['Grade'],
        term: data.part || csvRow['Term/Part'],
        is_master: csvRow['Is Master'] === 'Yes',
        cover_image: coverImage
      }
    };

    let courseId;
    const { data: existingCourse } = await supabase.from('courses').select('id').eq('slug', courseSlug).single();
    if (existingCourse) {
      courseId = existingCourse.id;
      await supabase.from('courses').update(coursePayload).eq('id', courseId);
    } else {
      const { data: insertedCourse, error: cErr } = await supabase.from('courses').insert(coursePayload).select('id').single();
      if (cErr) {
        console.error(`Failed to insert course ${courseSlug}:`, cErr.message);
        continue;
      }
      courseId = insertedCourse.id;
    }

    // 2. Upsert Modules & Lessons (Linked to course_id ONLY)
    const units = data.units || [];
    for (const [uIndex, unit] of units.entries()) {
      const rawUnitCode = unit.unit_code || `u${uIndex + 1}`;
      // Ensure global uniqueness by prefixing with courseSlug
      const moduleSlug = `${courseSlug}_${rawUnitCode}`;
      
      const modPayload = {
        course_id: courseId,
        sub_course_id: null, // Modules link directly to courses, bypassing sub_courses
        slug: moduleSlug,
        title: unit.unit_name || `الوحدة ${uIndex + 1}`,
        order_index: uIndex
      };

      let moduleId;
      const { data: existingMod } = await supabase.from('modules').select('id').eq('course_id', courseId).eq('slug', moduleSlug).single();
      if (existingMod) {
        moduleId = existingMod.id;
        await supabase.from('modules').update(modPayload).eq('id', moduleId);
      } else {
        const { data: insertedMod, error: modErr } = await supabase.from('modules').insert(modPayload).select('id').single();
        if (modErr) {
          console.error(`Failed to insert module ${moduleSlug}:`, modErr.message);
          continue;
        }
        moduleId = insertedMod.id;
      }

      // 3. Upsert Lessons
      const lessons = unit.lessons || [];
      for (const [lIndex, lesson] of lessons.entries()) {
        const rawLessonCode = lesson.lesson_code || `l${lIndex + 1}`;
        // Ensure global uniqueness by prefixing with moduleSlug
        const lessonSlug = `${moduleSlug}_${rawLessonCode}`;
        
        const metadata = {
          start_page: lesson.start_page,
          end_page: lesson.end_page,
          youtube_resources: lesson.youtube_resources || lesson.videos || [],
          html_file_enabled: lesson.html_file_enabled,
          html_view_enabled: lesson.html_view_enabled,
          lesson_html: lesson.lesson_html,
          htmlfolder: lesson.htmlfolder,
          classrooms: lesson.classrooms || [],
          classroomsid: lesson.classroomsid || [],
          flashcards: lesson.flashcards || [],
          edu_games: lesson.edu_games || [],
          simulation: lesson.simulation,
          practices: lesson.practices || [],
          questions: lesson.questions || [],
          test: lesson.test,
          generated_video: lesson.generated_video,
          slides: lesson.slides || [],
          challenges: lesson.challenges || []
        };

        const lessonPayload = {
          module_id: moduleId,
          slug: lessonSlug,
          title: lesson.lesson_name || `الدرس ${lIndex + 1}`,
          order_index: lIndex,
          metadata: metadata
        };

        const { data: existingLesson } = await supabase.from('lessons').select('id').eq('module_id', moduleId).eq('slug', lessonSlug).single();
        if (existingLesson) {
          await supabase.from('lessons').update(lessonPayload).eq('id', existingLesson.id);
        } else {
          const { error: lesErr } = await supabase.from('lessons').insert(lessonPayload);
          if (lesErr) console.error(`Failed to insert lesson ${lessonSlug}:`, lesErr.message);
        }
      }
    }
  }

  console.log("\nMigration completed!");
}

runMigration();
