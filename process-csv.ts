import fs from 'fs';
import { parse } from 'csv-parse/sync';

function loadCSV(filePath: string) {
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  return parse(fileContent, {
    columns: true,
    skip_empty_lines: true
  });
}

const questions1 = loadCSV('questions_with_details.csv');
const questions2 = loadCSV('questions_with_details_lesson.csv');
console.log(`Loaded ${questions1.length} questions from first CSV.`);
console.log(`Loaded ${questions2.length} questions from second CSV.`);

const allQuestions = [...questions1, ...questions2];
const grouped = new Map();
let duplicates = 0;

for (const qRaw of allQuestions) {
  const q = qRaw as any;
  const lessonKey = q.lesson && q.lesson.trim() !== '' ? q.lesson.trim() : 'NULL';
  // Note: the prompt says "when the lesson is null... if the lesson is not null like last question csv file but the lesson question is repeat sometime so i need to link to question one time"
  
  const groupKey = `${q.course_slug}-${q.unit_code}-${lessonKey}`;
  if (!grouped.has(groupKey)) {
    grouped.set(groupKey, []);
  }
  
  const group = grouped.get(groupKey);
  
  // check for duplicate question content
  const isDuplicate = group.some((existing: any) => existing.content.trim() === q.content.trim());
  if (!isDuplicate) {
    group.push(q);
  } else {
    duplicates++;
  }
}

console.log(`Total unique groups: ${grouped.size}`);
console.log(`Skipped ${duplicates} duplicate questions.`);

let totalUniqueQs = 0;
for (const [key, qs] of grouped.entries()) {
  totalUniqueQs += qs.length;
}
console.log(`Total unique questions to insert: ${totalUniqueQs}`);

// Display the first group as a sample of structure
const firstGroupKey = Array.from(grouped.keys())[0];
console.log(`Sample group '${firstGroupKey}':`);
console.log(grouped.get(firstGroupKey).slice(0, 2));
