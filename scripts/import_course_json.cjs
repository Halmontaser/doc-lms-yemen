require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing Supabase credentials in .env file (VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required).");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Parse CSV helper
function parseCSV(content) {
  const lines = [];
  let currentLine = [];
  let currentField = '';
  let inQuotes = false;
  
  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (inQuotes) {
      if (char === '"') {
        if (content[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentLine.push(currentField);
        currentField = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && content[i + 1] === '\n') {
          i++;
        }
        currentLine.push(currentField);
        lines.push(currentLine);
        currentLine = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }
  if (currentLine.length > 0 || currentField.length > 0) {
    currentLine.push(currentField);
    lines.push(currentLine);
  }
  
  if (lines.length < 2) return {};
  const headers = lines[0].map(h => h.trim());
  const map = {};
  
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    if (!row || row.length === 0 || !row[0]) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx] !== undefined ? row[idx].trim() : '';
    });
    if (obj['Filename']) {
      map[obj['Filename'].toLowerCase()] = obj;
      const baseName = obj['Filename'].replace(/\.json$/i, '').replace(/_final$/i, '').toLowerCase();
      map[baseName] = obj;
    }
    if (obj['Subject Code']) {
      map[obj['Subject Code'].toLowerCase()] = obj;
    }
  }
  return map;
}

// Load CSV metadata if available
function loadCoursesCSV() {
  const candidates = [
    path.join(__dirname, '..', 'public', 'courses_data.csv'),
    path.join(__dirname, '..', 'courses_data.csv'),
    'E:/Books/lms_yemen/public/courses_data.csv'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const content = fs.readFileSync(p, 'utf-8');
        return parseCSV(content);
      } catch (e) {
        console.warn(`⚠️ Warning: Failed to read CSV at ${p}:`, e.message);
      }
    }
  }
  return {};
}

// Extract grade and term from filename or code
function inferYearAndTerm(filename, subjectCode) {
  const s = `${filename} ${subjectCode || ''}`.toLowerCase();
  
  let grade = null;
  let term = null;
  
  // Term matching: p1, part1, term1 -> 1; p2, part2, term2 -> 2
  const termMatch = s.match(/(?:p|part|term)[-_]?([1-3])/i);
  if (termMatch) {
    term = parseInt(termMatch[1], 10);
  }
  
  // Grade matching: 7th, 8th, 9th, 10th, 11th, 12th or adb10, math7, sci9
  const gradeThMatch = s.match(/(\d+)\s*th/i);
  if (gradeThMatch) {
    grade = parseInt(gradeThMatch[1], 10);
  } else {
    const codeGradeMatch = s.match(/[a-z]+(\d{1,2})(?:p[1-3])?/i);
    if (codeGradeMatch) {
      grade = parseInt(codeGradeMatch[1], 10);
    }
  }
  
  return { grade, term };
}

async function getOrCreateDefaultTenant() {
  let { data: tenants } = await supabase.from('tenants').select('id').limit(1);
  if (tenants && tenants.length > 0) return tenants[0].id;
  
  const { data: newTenant, error } = await supabase.from('tenants').insert({
    name: 'Default Tenant',
    domain: 'default'
  }).select('id').single();
  
  if (error) {
    throw new Error(`Failed to create tenant: ${error.message}`);
  }
  return newTenant.id;
}

async function importSingleCourseJson(filePath, options = {}) {
  const {
    explicitYear = null,
    explicitTerm = null,
    csvMap = {},
    tenantId = null,
    dryRun = false
  } = options;

  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  let rawContent = fs.readFileSync(filePath, 'utf-8');
  if (rawContent.charCodeAt(0) === 0xFEFF) {
    rawContent = rawContent.slice(1);
  }
  const data = JSON.parse(rawContent);
  const baseFilename = path.basename(filePath);
  const fileStem = baseFilename.replace(/\.json$/i, '').replace(/_final$/i, '');
  
  // Look up metadata from CSV
  const csvKey = baseFilename.toLowerCase();
  const csvRow = csvMap[csvKey] || csvMap[fileStem.toLowerCase()] || csvMap[data.subject_code?.toLowerCase()] || {};
  
  // Inferred values
  const inferred = inferYearAndTerm(baseFilename, data.subject_code);
  
  // Resolve Year / Grade (Priority: explicitYear -> data.grade -> csvRow.Grade -> inferred)
  let year = explicitYear !== null ? parseInt(explicitYear, 10) : null;
  if (year === null && data.grade !== undefined && data.grade !== null && data.grade !== '') {
    year = parseInt(data.grade, 10);
  }
  if ((year === null || isNaN(year)) && csvRow['Grade']) {
    year = parseInt(csvRow['Grade'], 10);
  }
  if ((year === null || isNaN(year)) && inferred.grade !== null) {
    year = inferred.grade;
  }
  
  // Resolve Term / Part (Priority: explicitTerm -> data.term/part -> csvRow.Term -> inferred)
  let term = explicitTerm !== null ? parseInt(explicitTerm, 10) : null;
  if (term === null && (data.term !== undefined || data.part !== undefined)) {
    term = parseInt(data.term ?? data.part, 10);
  }
  if ((term === null || isNaN(term)) && csvRow['Term/Part']) {
    term = parseInt(csvRow['Term/Part'], 10);
  }
  if ((term === null || isNaN(term)) && inferred.term !== null) {
    term = inferred.term;
  }
  
  // Fallbacks if still undefined
  if (year === null || isNaN(year)) year = 0;
  if (term === null || isNaN(term)) term = 1;
  
  const courseSlug = (data.subject_code || fileStem).toLowerCase();
  const title = data.title || csvRow['Title'] || data.subject || courseSlug;
  const subject = data.subject || csvRow['Subject'] || '';
  
  // Resolve cover image
  let coverImage = data.cover_image || csvRow['Cover Image URL'] || null;
  if (coverImage && !coverImage.startsWith('http')) {
    const parentCode = csvRow['Parent Subject Code'] || csvRow['Subject Code'] || courseSlug;
    coverImage = `https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/${parentCode}/${coverImage}`;
  }

  const coursePayload = {
    slug: courseSlug,
    title: title,
    subject: subject,
    grade: year > 0 ? `Grade ${year}` : (csvRow['Grade'] ? `Grade ${csvRow['Grade']}` : 'General'),
    status: 'published',
    is_published: true,
    tenant_id: tenantId,
    metadata: {
      year: year,
      grade: year,
      term: term,
      subject_code: data.subject_code || courseSlug,
      parent_subject_code: data.parent_subject_code || csvRow['Parent Subject Code'] || null,
      cover_image: coverImage,
      is_master: csvRow['Is Master'] === 'Yes',
      htmlfolder: data.htmlfolder || courseSlug,
      features: data.features || {},
      page_offset: data.page_offset || 0,
      source_file: baseFilename
    }
  };

  console.log(`\n📚 Processing Course: [${courseSlug}]`);
  console.log(`   Title: ${title}`);
  console.log(`   Subject: ${subject}`);
  console.log(`   Year / Grade: ${year} (${coursePayload.grade}) | Term: ${term}`);
  console.log(`   Units: ${(data.units || []).length}`);

  if (dryRun) {
    console.log(`   [DRY-RUN] Course payload:`, JSON.stringify(coursePayload, null, 2));
    return { success: true, dryRun: true, courseSlug, year, term };
  }

  // 1. Upsert Course
  let courseId;
  const { data: existingCourse } = await supabase.from('courses').select('id').eq('slug', courseSlug).maybeSingle();
  if (existingCourse) {
    courseId = existingCourse.id;
    const { error: updErr } = await supabase.from('courses').update(coursePayload).eq('id', courseId);
    if (updErr) throw new Error(`Failed to update course ${courseSlug}: ${updErr.message}`);
    console.log(`   ✓ Course updated (ID: ${courseId})`);
  } else {
    const { data: inserted, error: insErr } = await supabase.from('courses').insert(coursePayload).select('id').single();
    if (insErr) throw new Error(`Failed to insert course ${courseSlug}: ${insErr.message}`);
    courseId = inserted.id;
    console.log(`   ✓ Course inserted (ID: ${courseId})`);
  }

  // 2. Upsert Units / Modules
  const units = data.units || [];
  let totalLessonsCount = 0;

  for (let uIdx = 0; uIdx < units.length; uIdx++) {
    const unit = units[uIdx];
    const rawUnitCode = unit.unit_code || `u${uIdx + 1}`;
    const moduleSlug = `${courseSlug}_${rawUnitCode}`.toLowerCase();
    
    const modPayload = {
      course_id: courseId,
      sub_course_id: null,
      slug: moduleSlug,
      title: unit.unit_name || `الوحدة ${uIdx + 1}`,
      order_index: uIdx,
      metadata: {
        unit_code: rawUnitCode,
        start_page: unit.start_page,
        end_page: unit.end_page,
        assessments: unit.assessments || [],
        exercises: unit.exercises || []
      }
    };

    let moduleId;
    const { data: existingMod } = await supabase.from('modules').select('id').eq('course_id', courseId).eq('slug', moduleSlug).maybeSingle();
    if (existingMod) {
      moduleId = existingMod.id;
      await supabase.from('modules').update(modPayload).eq('id', moduleId);
    } else {
      const { data: insertedMod, error: modErr } = await supabase.from('modules').insert(modPayload).select('id').single();
      if (modErr) {
        console.error(`   ⚠️ Failed to upsert module ${moduleSlug}: ${modErr.message}`);
        continue;
      }
      moduleId = insertedMod.id;
    }

    // 3. Upsert Lessons
    const lessons = unit.lessons || [];
    for (let lIdx = 0; lIdx < lessons.length; lIdx++) {
      const lesson = lessons[lIdx];
      const rawLessonCode = lesson.lesson_code || `l${lIdx + 1}`;
      const lessonSlug = `${moduleSlug}_${rawLessonCode}`.toLowerCase();

      const lessonMetadata = {
        start_page: lesson.start_page,
        end_page: lesson.end_page,
        physical_start_page: lesson.physical_start_page,
        physical_end_page: lesson.physical_end_page,
        lesson_code: rawLessonCode,
        lesson_name: lesson.lesson_name,
        lesson_html: lesson.lesson_html || (lesson.html_path ? lesson.html_path.replace(/\\/g, '/') : null),
        htmlfolder: lesson.htmlfolder || data.htmlfolder || courseSlug,
        html_file_enabled: lesson.html_file_enabled ?? true,
        html_view_enabled: lesson.html_view_enabled ?? true,
        youtube_resources: lesson.youtube_resources || lesson.videos || [],
        flashcards: lesson.flashcards || [],
        questions: lesson.questions || [],
        practices: lesson.practices || [],
        challenges: lesson.challenges || [],
        classrooms: lesson.classrooms || [],
        classroomsid: lesson.classroomsid || [],
        simulation: lesson.simulation || null,
        slides: lesson.slides || []
      };

      const lessonPayload = {
        module_id: moduleId,
        slug: lessonSlug,
        title: lesson.lesson_name || `الدرس ${lIdx + 1}`,
        order_index: lIdx,
        metadata: lessonMetadata
      };

      const { data: existingLesson } = await supabase.from('lessons').select('id').eq('module_id', moduleId).eq('slug', lessonSlug).maybeSingle();
      if (existingLesson) {
        await supabase.from('lessons').update(lessonPayload).eq('id', existingLesson.id);
      } else {
        const { error: lesErr } = await supabase.from('lessons').insert(lessonPayload);
        if (lesErr) {
          console.error(`   ⚠️ Failed to insert lesson ${lessonSlug}: ${lesErr.message}`);
        }
      }
      totalLessonsCount++;
    }
  }

  console.log(`   ✓ Successfully imported ${units.length} modules, ${totalLessonsCount} lessons.`);
  return {
    success: true,
    courseSlug,
    courseId,
    year,
    term,
    modulesCount: units.length,
    lessonsCount: totalLessonsCount
  };
}

async function main() {
  const args = process.argv.slice(2);
  let fileArg = null;
  let dirArg = null;
  let explicitYear = null;
  let explicitTerm = null;
  let dryRun = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--file' || args[i] === '-f') {
      fileArg = args[++i];
    } else if (args[i] === '--dir' || args[i] === '-d') {
      dirArg = args[++i];
    } else if (args[i] === '--year' || args[i] === '-y') {
      explicitYear = args[++i];
    } else if (args[i] === '--term' || args[i] === '-t') {
      explicitTerm = args[++i];
    } else if (args[i] === '--dry-run') {
      dryRun = true;
    }
  }

  console.log("==================================================");
  console.log("🚀 LMS Yemen - Supabase Course & JSON Importer");
  console.log("==================================================");

  const tenantId = await getOrCreateDefaultTenant();
  console.log(`✓ Connected to Supabase tenant: ${tenantId}`);

  const csvMap = loadCoursesCSV();
  console.log(`✓ Loaded ${Object.keys(csvMap).length} metadata mappings from courses_data.csv`);

  const filesToImport = [];

  if (fileArg) {
    filesToImport.push(path.resolve(fileArg));
  } else if (dirArg) {
    const dirPath = path.resolve(dirArg);
    if (!fs.existsSync(dirPath)) {
      console.error(`❌ Directory not found: ${dirPath}`);
      process.exit(1);
    }
    const all = fs.readdirSync(dirPath);
    // Prioritize *_final.json, then other .json
    const finals = all.filter(f => f.endsWith('_final.json')).map(f => path.join(dirPath, f));
    if (finals.length > 0) {
      filesToImport.push(...finals);
    } else {
      const jsons = all.filter(f => f.endsWith('.json') && !f.startsWith('.')).map(f => path.join(dirPath, f));
      filesToImport.push(...jsons);
    }
  } else {
    // Default search in standard OCR output directory
    const defaultDir = 'E:/Books/schoolpook/OCR-Deployment/input/1th/workflow/output';
    if (fs.existsSync(defaultDir)) {
      const all = fs.readdirSync(defaultDir);
      const finals = all.filter(f => f.endsWith('_final.json')).map(f => path.join(defaultDir, f));
      filesToImport.push(...finals);
    }
  }

  if (filesToImport.length === 0) {
    console.log("ℹ️ No JSON files specified or found.");
    console.log("\nUsage:");
    console.log("  node scripts/import_course_json.cjs --file <path_to_json> [--year <grade>] [--term <term>]");
    console.log("  node scripts/import_course_json.cjs --dir <path_to_dir> [--year <grade>] [--term <term>]");
    console.log("  node scripts/import_course_json.cjs --dir E:/Books/schoolpook/OCR-Deployment/input/1th/workflow/output");
    process.exit(0);
  }

  console.log(`Found ${filesToImport.length} files to import.`);

  const results = [];
  for (const f of filesToImport) {
    try {
      const res = await importSingleCourseJson(f, {
        explicitYear,
        explicitTerm,
        csvMap,
        tenantId,
        dryRun
      });
      results.push(res);
    } catch (err) {
      console.error(`❌ Error importing ${path.basename(f)}:`, err.message);
    }
  }

  console.log("\n==================================================");
  console.log(`🏁 Import Process Completed! (${results.length}/${filesToImport.length} succeeded)`);
  console.log("==================================================");
}

// Export functions for programmatic / MCP usage
module.exports = {
  importSingleCourseJson,
  loadCoursesCSV,
  getOrCreateDefaultTenant,
  inferYearAndTerm
};

if (require.main === module) {
  main().catch(err => {
    console.error("Fatal Error:", err);
    process.exit(1);
  });
}
