const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(process.env.VITE_SUPABASE_URL, key);

async function checkTenantCourses() {
  const { data: tenants } = await supabase.from('tenants').select('id, slug');
  console.log('Tenants:', tenants);
  const general = tenants.find(t => t.slug === 'general') || tenants[0];

  const { data, error } = await supabase.from('courses')
    .select('id, slug, title, subject, metadata, status, tenant_id')
    .eq('tenant_id', general.id)
    .eq('status', 'published')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log(`Published courses for tenant ${general.slug}: ${data.length}`);
  
  const masters = [];
  const children = [];
  const regulars = [];

  data.forEach(c => {
    const isMaster = c.metadata?.is_master === true;
    const parentCode = c.metadata?.parent_subject_code;
    if (isMaster) {
      masters.push({ slug: c.slug, title: c.title, parentCode });
    } else if (parentCode && parentCode.trim()) {
      children.push({ slug: c.slug, title: c.title, parentCode });
    } else {
      regulars.push({ slug: c.slug, title: c.title });
    }
  });

  console.log(`\nMasters (${masters.length}):`);
  masters.forEach(m => console.log(`  [${m.slug}] parent=${m.parentCode} - ${m.title}`));

  console.log(`\nChildren (${children.length}):`);
  children.forEach(c => console.log(`  [${c.slug}] parent=${c.parentCode} - ${c.title}`));

  console.log(`\nRegular (${regulars.length}):`);
  regulars.slice(0, 10).forEach(r => console.log(`  [${r.slug}] - ${r.title}`));
}

checkTenantCourses();
