import fs from 'fs';
import path from 'path';

const p = path.resolve('metadata_subcourse.json');
const data = JSON.parse(fs.readFileSync(p, 'utf-8'));

console.log('--- islamic7p1 in metadata_subcourse.json ---');
const isl = data['islamic7p1'];
if (isl) {
  console.log('subject:', isl.subject, 'units count:', isl.units?.length);
  if (isl.units?.[0]) {
    console.log('unit 0:', isl.units[0].unit_name, 'lessons:', isl.units[0].lessons?.map((l: any) => l.lesson_name));
    if (isl.units[0].lessons?.[0]) {
      console.log('lesson 0 keys:', Object.keys(isl.units[0].lessons[0]));
      console.log('lesson 0 questions count:', isl.units[0].lessons[0].questions?.length);
      console.log('lesson 0 flashcards count:', isl.units[0].lessons[0].flashcards?.length);
    }
  }
} else {
  console.log('islamic7p1 not found in metadata_subcourse.json');
}

console.log('--- ara7p1 in metadata_subcourse.json ---');
const ara = data['ara7p1'];
if (ara) {
  console.log('subject:', ara.subject, 'units count:', ara.units?.length);
}
