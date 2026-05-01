import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function fix() {
  const { data } = await supabase.from('activities').select('id, data').ilike('data->>url', '%/static-courses/%');
  let updates = [];
  
  for (const a of data) {
    if (!a.data || !a.data.url) continue;
    let url = a.data.url;
    let changed = false;

    // Fix Math URLs
    if (/math\d+p\d+u\d+l\d+\.html/.test(url)) {
      url = url.replace(/math(\d+)p\d+u(\d+)l(\d+)\.html/, 'math$1u$2l$3.html');
      changed = true;
    }
    // Fix Ne URLs
    else if (/ne\d+p\d+u\d+l\d+\.html/.test(url)) {
      url = url.replace(/ne(\d+)p\d+u(\d+)l(\d+)\.html/, 'ne$1u$2l$3.html');
      changed = true;
    }
    // Fix Arabic URLs
    else if (/(ara|ar)\d+p\d+-u\d+\.html/.test(url)) {
      url = url.replace(/(ara|ar)(\d+)p\d+-u(\d+)\.html/, '$1$2u$3.html');
      changed = true;
    }
    // Fix Sci URLs
    else if (/sci\d+p\d+-u\d+\.html/.test(url)) {
      url = url.replace(/sci(\d+)p\d+-u(\d+)\.html/, 'sci$1u$2.html');
      changed = true;
    }

    if (changed && url !== a.data.url) {
      updates.push({ id: a.id, data: { ...a.data, url } });
    }
  }

  console.log(`Found ${updates.length} to update`);
  
  let success = 0;
  for (const u of updates) {
    const { error } = await supabase.from('activities').update({ data: u.data }).eq('id', u.id);
    if (!error) success++;
  }
  
  console.log(`Successfully updated ${success} activities.`);
}

fix();
