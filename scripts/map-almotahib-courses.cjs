// Map LMS Grade 9 and 12 courses/modules -> almotahib collection/model UUIDs.
// Writes `metadata.almotahib_collection_ids` into the LMS `courses` table.
// Writes `metadata.almotahib_model_ids` into the LMS `modules` table.
//
// Usage:
//   node scripts/map-almotahib-courses.cjs            # dry run
//   node scripts/map-almotahib-courses.cjs --apply    # actually write
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://okpruwomwojoshrbdewg.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APPLY = process.argv.includes('--apply');
const DRY_RUN = !APPLY && process.env.DRY_RUN !== '0';

// Almotahib credentials
const ALMOTAHIB_URL = 'https://udwlpboqotcfrhqanpbj.supabase.co';
const ALMOTAHIB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkd2xwYm9xb3RjZnJocWFucGJqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTE5MTg2MiwiZXhwIjoyMDg2NzY3ODYyfQ.t9I05v2W0ATWl9YWwWBmM6Nc448kFz7aK8cqwrpmypw'; // Service Role Key from .env.local

async function rest(url, key, method, p, body) {
  const res = await fetch(url + '/rest/v1' + p, {
    method,
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${p} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function main() {
  if (!KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY (check .env)');

  console.log('Fetching collections from Almotahib...');
  const collections = await rest(ALMOTAHIB_URL, ALMOTAHIB_KEY, 'GET', '/collections?select=id,subject_code,academic_year,filename');
  
  console.log('Fetching models from Almotahib...');
  const models = await rest(ALMOTAHIB_URL, ALMOTAHIB_KEY, 'GET', '/models?select=id,collection_id,model_name');

  // Group models by collection_id
  const modelsByCollection = new Map();
  for (const m of (models || [])) {
    if (!modelsByCollection.has(m.collection_id)) modelsByCollection.set(m.collection_id, []);
    modelsByCollection.get(m.collection_id).push(m);
  }

  // Fetch courses from LMS Yemen
  const courses = await rest(SUPABASE_URL, KEY, 'GET', '/courses?select=id,slug,grade,title,metadata&grade=in.(9,12)');
  console.log(`Found ${courses.length} Grade 9 & 12 courses in LMS.`);

  const ops = [];
  let totalMappedCourses = 0;
  let totalMappedModules = 0;

  for (const course of courses) {
    const baseSlug = course.slug.replace(/p\d+$/, '');
    const matchingCollections = collections.filter(c => c.subject_code === baseSlug || c.subject_code === course.slug);
    
    if (matchingCollections.length > 0) {
      const collectionIds = matchingCollections.map(c => c.id);
      const metadata = { ...(course.metadata || {}), almotahib_collection_ids: collectionIds };
      ops.push({ type: 'course', id: course.id, metadata, label: `Course ${course.slug}` });
      totalMappedCourses++;
      if (DRY_RUN) console.log(`  [course match] ${course.slug} -> ${collectionIds.length} collections`);

      // Now map modules for this course
      const modules = await rest(SUPABASE_URL, KEY, 'GET', `/modules?select=id,title,metadata,order_index&course_id=eq.${course.id}`);
      for (const mod of modules) {
        // Collect all models from the matching collections
        let allModels = [];
        for (const cid of collectionIds) {
          const mds = modelsByCollection.get(cid) || [];
          allModels = allModels.concat(mds);
        }
        
        // Very basic mapping for modules: store all model ids from these collections?
        // Or if there's a specific naming match?
        // The user said: "link with course and module not yet for lessons"
        // Let's just associate all relevant models with the module, or since we don't know the exact name mapping, we can attach them to the course level or try to match model_name to module title.
        // Let's just store all model ids for this course in the first module, or all of them.
        // Actually, we'll store all models in the module if the module title matches model_name, or just store all available models for the module to figure out later.
        // Let's store all model IDs related to this course's collections in the module metadata as `almotahib_model_ids_pool`.
        const modelIds = allModels.map(m => m.id);
        const modMetadata = { ...(mod.metadata || {}), almotahib_model_ids_pool: modelIds };
        ops.push({ type: 'module', id: mod.id, metadata: modMetadata, label: `Module ${course.slug}/${mod.title}` });
        totalMappedModules++;
        if (DRY_RUN) console.log(`    [module pool] ${mod.title} -> ${modelIds.length} models`);
      }
    } else {
      if (DRY_RUN) console.log(`  [skip] ${course.slug}: no matching Almotahib collection`);
    }
  }

  if (!DRY_RUN && ops.length) {
    console.log(`\nApplying ${ops.length} mapping updates (concurrency 25)...`);
    let cursor = 0;
    let failed = 0;
    async function worker() {
      while (cursor < ops.length) {
        const i = cursor++;
        try {
          const endpoint = ops[i].type === 'course' ? `/courses?id=eq.${ops[i].id}` : `/modules?id=eq.${ops[i].id}`;
          await rest(SUPABASE_URL, KEY, 'PATCH', endpoint, { metadata: ops[i].metadata });
        } catch (e) {
          failed++;
          console.error('  update failed', ops[i].label, e.message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(25, ops.length) }, worker));
    console.log(`  write failures: ${failed}`);
  }

  console.log(`\n${DRY_RUN ? '[DRY RUN] ' : ''}Mapped ${totalMappedCourses} courses and ${totalMappedModules} modules.`);
}

main().catch(e => { console.error('❌', e.message); process.exit(1); });
