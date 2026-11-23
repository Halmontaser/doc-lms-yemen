import fs from 'fs';

const files = {
  islm: 'E:\\Books\\output\\7th\\islam7\\islam7_with_ocr.json',
  ara: 'E:\\Books\\output\\7th\\Arabic_part1_7th_\\Arabic_part1_7th__with_ocr.json',
  sci: 'E:\\Books\\output\\7th\\science_part1_7th\\sci7_with_ocr.json'
};

for (const [key, filePath] of Object.entries(files)) {
  console.log(`\n=== File: ${key} (${filePath}) ===`);
  if (!fs.existsSync(filePath)) {
    console.log('File does NOT exist!');
    continue;
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  console.log('Top keys:', Object.keys(raw));
  console.log('subject:', raw.subject, 'subject_code:', raw.subject_code, 'grade:', raw.grade, 'term:', raw.term);
  console.log('units count:', raw.units?.length);
  if (raw.units && raw.units.length > 0) {
    const u0 = raw.units[0];
    console.log('Unit 0 keys:', Object.keys(u0));
    console.log('Unit 0 name:', u0.unit_name, 'code:', u0.unit_code, 'pages:', u0.start_page, '->', u0.end_page);
    console.log('Unit 0 lessons count:', u0.lessons?.length);
    if (u0.lessons && u0.lessons.length > 0) {
      const l0 = u0.lessons[0];
      console.log('Lesson 0 keys:', Object.keys(l0));
      console.log('Lesson 0 name:', l0.lesson_name, 'code:', l0.lesson_code, 'pages:', l0.start_page, '->', l0.end_page);
    }
  }
  if (raw.pages) {
    console.log('pages count:', raw.pages.length);
  }
}
