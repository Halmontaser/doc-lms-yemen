import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function fixActivityUrls() {
  console.log('🔄 Fetching activities to fix URLs...');

  // 1. Fetch activities with 'embed' type
  const { data: allActivities, error: allFetchError } = await supabase
    .from('activities')
    .select('id, data, type_id');

  if (allFetchError) {
    console.error('❌ Error fetching activities:', allFetchError);
    return;
  }

  const { data: typeData } = await supabase.from('activity_types').select('id, name').eq('name', 'embed').single();
  const embedTypeId = typeData?.id;

  if (!embedTypeId) {
    console.error('❌ Could not find "embed" activity type ID');
    return;
  }

  const embedActivities = allActivities.filter(a => a.type_id === embedTypeId);
  console.log(`🔍 Found ${embedActivities.length} embed activities.`);

  let fixCount = 0;

  for (const activity of embedActivities) {
    const data = activity.data || {};
    let url = data.url || data.embed_url;

    if (!url || typeof url !== 'string') continue;

    // Check if it needs fixing
    if (url.includes('\\') || url.includes('/lessons/')) {
      const originalUrl = url;
      // Normalize
      url = url.replace(/\\/g, '/');
      url = url.replace('/lessons/', '/static-courses/');

      const updatedData = { ...data };
      if (updatedData.url) updatedData.url = url;
      if (updatedData.embed_url) updatedData.embed_url = url;

      const { error: updateError } = await supabase
        .from('activities')
        .update({ data: updatedData })
        .eq('id', activity.id);

      if (updateError) {
        console.error(`❌ Failed to update activity ${activity.id}:`, updateError);
      } else {
        console.log(`✅ Fixed: ${originalUrl} -> ${url}`);
        fixCount++;
      }
    }
  }

  console.log(`\n🎉 Finished! Fixed ${fixCount} activity URLs.`);
}

fixActivityUrls().catch(console.error);
