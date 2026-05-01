import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function migrate() {
  console.log('Migrating /lessons/ paths to /static-courses/...');

  const { data: activities, error } = await supabase
    .from('activities')
    .select('id, data')
    .or('data->>url.ilike.%/lessons/%,data->>embed_url.ilike.%/lessons/%');

  if (error) {
    console.error('Error fetching activities:', error);
    return;
  }

  console.log(`Found ${activities?.length || 0} activities to update.`);

  let updatedCount = 0;
  for (const activity of activities || []) {
    let changed = false;
    const newData = { ...activity.data };

    if (newData.url && newData.url.includes('/lessons/')) {
      newData.url = newData.url.replace('/lessons/', '/static-courses/');
      changed = true;
    }
    if (newData.embed_url && newData.embed_url.includes('/lessons/')) {
      newData.embed_url = newData.embed_url.replace('/lessons/', '/static-courses/');
      changed = true;
    }

    if (changed) {
      const { error: updateError } = await supabase
        .from('activities')
        .update({ data: newData })
        .eq('id', activity.id);

      if (updateError) {
        console.error(`Error updating activity ${activity.id}:`, updateError);
      } else {
        updatedCount++;
      }
    }
  }

  console.log(`Successfully migrated ${updatedCount} activities.`);
}

migrate();
