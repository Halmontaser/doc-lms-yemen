import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();
const envPath = fs.existsSync('.env') ? '.env' : '../../../../.env';
dotenv.config({ path: envPath });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function run() {
  console.log("Fetching all courses...");
  
  // Need to handle pagination if courses > 1000
  let allCourses = [];
  let from = 0;
  let step = 1000;
  while (true) {
      const { data: courses, error } = await supabase.from('courses')
          .select('id, slug, metadata')
          .range(from, from + step - 1);
          
      if (error) {
          console.error("Error fetching courses:", error);
          process.exit(1);
      }
      
      if (!courses || courses.length === 0) break;
      
      allCourses.push(...courses);
      if (courses.length < step) break;
      from += step;
  }
  
  console.log(`Fetched ${allCourses.length} courses.`);

  // Group courses by base slug
  // We use regex to strip 'p1', 'p2', 'p3' from the end
  const courseGroups = new Map();
  
  for (const course of allCourses) {
      const baseSlugMatch = course.slug.match(/^(.*?)(p\d+)?$/i);
      const baseSlug = baseSlugMatch ? baseSlugMatch[1].toLowerCase() : course.slug.toLowerCase();
      
      if (!courseGroups.has(baseSlug)) {
          courseGroups.set(baseSlug, []);
      }
      courseGroups.get(baseSlug).push(course);
  }

  let updatePromises = [];
  let updatedCount = 0;

  for (const [baseSlug, courses] of courseGroups.entries()) {
      // Check if this group has a p2
      const hasP2 = courses.some(c => c.slug.toLowerCase().endsWith('p2'));
      
      for (const course of courses) {
          let expectedTerm = null;
          
          if (course.slug.toLowerCase().endsWith('p1')) {
              expectedTerm = hasP2 ? 1 : 0;
          } else if (course.slug.toLowerCase().endsWith('p2')) {
              expectedTerm = 2;
          } else if (course.slug.toLowerCase().endsWith('p3')) {
              expectedTerm = 3;
          } else {
              // If it doesn't end with pX, default to 0
              expectedTerm = 0;
          }

          // Check if it needs updating
          const currentMetadata = course.metadata || {};
          if (currentMetadata.term !== expectedTerm) {
              const newMetadata = { ...currentMetadata, term: expectedTerm };
              
              updatePromises.push(
                  supabase.from('courses')
                      .update({ metadata: newMetadata })
                      .eq('id', course.id)
              );
              
              updatedCount++;
              console.log(`Updating ${course.slug}: term -> ${expectedTerm}`);
          }
      }
  }

  console.log(`\nFound ${updatedCount} courses that need updating. Executing updates...`);
  
  // Execute updates in batches to avoid overwhelming the database
  const batchSize = 50;
  for (let i = 0; i < updatePromises.length; i += batchSize) {
      const batch = updatePromises.slice(i, i + batchSize);
      await Promise.all(batch);
      process.stdout.write(`Updated ${Math.min(i + batchSize, updatePromises.length)}/${updatePromises.length}\r`);
  }
  
  console.log(`\n\nSuccessfully updated term values for ${updatedCount} courses!`);
}

run().catch(console.error);
