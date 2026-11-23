const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(process.env.VITE_SUPABASE_URL, key);

const mapping = {
  'rd10p1': 'ar10p1',
  'rd10p2': 'ar10p2',
  'rd11p1': 'ar11p1',
  'rd11p2': 'ar11p2',
  'rd12p1': 'ar12p1',
};

async function updateDb() {
  for (const [slug, parent] of Object.entries(mapping)) {
    const { data: existing } = await supabase.from('courses').select('id, metadata').eq('slug', slug);
    if (existing && existing.length > 0) {
      for (const row of existing) {
        const newMeta = { ...(row.metadata || {}), parent_subject_code: parent, is_master: false };
        const { error } = await supabase.from('courses').update({ metadata: newMeta }).eq('id', row.id);
        if (error) console.error(`Failed to update ${slug}:`, error.message);
        else console.log(`Updated DB course ${slug} (${row.id}) -> parent_subject_code: ${parent}`);
      }
    } else {
      console.log(`Course ${slug} not found in DB`);
    }
  }
}

updateDb();
