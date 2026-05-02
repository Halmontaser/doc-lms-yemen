import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY!
);

async function run() {
  console.log('Checking activity paths and hierarchy...');

  const { data: activities, error } = await supabase
    .from('activities')
    .select(`
      id,
      title,
      parent_type,
      parent_id,
      data
    `)
    .limit(100);

  if (error) {
    console.error('Error fetching activities:', error);
    return;
  }

  for (const activity of activities) {
    console.log(`Activity: ${activity.title} (${activity.id})`);
    console.log(`  Parent Type: ${activity.parent_type}`);
    console.log(`  Current URL: ${activity.data?.url}`);
    
    let subcourseSlug = 'unknown';

    if (activity.parent_type === 'subcourse') {
      const { data: sc } = await supabase
        .from('sub_courses')
        .select('slug')
        .eq('id', activity.parent_id)
        .single();
      subcourseSlug = sc?.slug || 'unknown';
    } else if (activity.parent_type === 'lesson') {
      const { data: lesson } = await supabase
        .from('lessons')
        .select('module:modules(sub_course:sub_courses(slug))')
        .eq('id', activity.parent_id)
        .single();
      
      // @ts-ignore
      subcourseSlug = lesson?.module?.sub_course?.slug || 'unknown';
    }

    console.log(`  Detected Subcourse Slug: ${subcourseSlug}`);
    console.log('---');
  }
}

run().catch(console.error);
