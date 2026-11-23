const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(process.env.VITE_SUPABASE_URL, key);

async function checkCourses() {
  const { data, error } = await supabase
    .from('courses')
    .select('id, slug, title, metadata')
    .limit(200);

  if (error) {
    console.error('Error fetching courses:', error);
    return;
  }

  console.log(`Fetched ${data.length} courses from Supabase:`);
  let withParent = 0;
  let isMasterCount = 0;
  data.forEach(c => {
    const p = c.metadata?.parent_subject_code;
    const isM = c.metadata?.is_master;
    if (p) {
      console.log(`CHILD: [${c.slug}] "${c.title}" -> parent: ${p}`);
      withParent++;
    }
    if (isM) {
      console.log(`MASTER: [${c.slug}] "${c.title}"`);
      isMasterCount++;
    }
  });
  console.log(`\nSummary: withParent=${withParent}, isMaster=${isMasterCount}`);
}

checkCourses();
