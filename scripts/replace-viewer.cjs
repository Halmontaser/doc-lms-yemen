const fs = require('fs');
const dDrivePath = 'D:/projects/cloudflarepages/src/pages/PrintedPagesViewer.tsx';
const targetPath = 'src/components/ActivityRenderers.tsx';

const dDriveCode = fs.readFileSync(dDrivePath, 'utf8');
let targetCode = fs.readFileSync(targetPath, 'utf8');

// Extract the component code from dDriveCode
const match = dDriveCode.match(/export function PrintedPagesViewer\(\) \{([\s\S]*?)^\}/m);
if (!match) throw new Error('Could not find PrintedPagesViewer in D drive');
let newComponentBody = match[1];

// Remove the state hooks for subject, unit, lesson
newComponentBody = newComponentBody.replace(
  /const \[subject, setSubject\].*?\n.*?setLesson\('l1'\);\n/s,
  ''
);

// Remove the URLSearchParams logic
newComponentBody = newComponentBody.replace(
  /useEffect\(\(\) => \{\n.*?const params = new URLSearchParams\([^)]+\);\n(?:.*?\n){17}.*?\}, \[\]\);\n/s,
  `
  // Use data props
  const subject = data?.subject_code || 'adb10p1';
  const unit = cleanUnitCode(data?.unit_code || data?.unit_id);
  const lesson = cleanLessonCode(data?.lesson_code || data?.lesson_id);
  const startPage = data?.start_page || 1;
  const endPage = data?.end_page || (data?.total_pages ? startPage + data.total_pages - 1 : 10);
`
);
newComponentBody = newComponentBody.replace(/const \[startPage, setStartPage\] = useState\(.*?\);\n/g, '');
newComponentBody = newComponentBody.replace(/const \[endPage, setEndPage\] = useState\(.*?\);\n/g, '');
newComponentBody = newComponentBody.replace(/const totalPages = Math\.max\(1, endPage - startPage \+ 1\);\n/g, 'const totalPages = Math.max(1, endPage - startPage + 1);\n');

// Update generatePageImageUrl arguments to use customBuckets
newComponentBody = newComponentBody.replace(
  /generatePageImageUrl\(subject, unit, lesson, pageNum, 600\)/g,
  'generatePageImageUrl(data, pageNum, 600, customBuckets?.images)'
);
newComponentBody = newComponentBody.replace(
  /generatePageImageUrl\(subject, unit, lesson, pageNum, 900\)/g,
  'generatePageImageUrl(data, pageNum, 900, customBuckets?.images)'
);
newComponentBody = newComponentBody.replace(
  /generatePageImageUrl\(subject, unit, lesson, pageNum, 1200\)/g,
  'generatePageImageUrl(data, pageNum, 1200, customBuckets?.images)'
);

// Construct the new component string
const newComponentStr = 'export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {' + newComponentBody + '}';

const replaced = targetCode.replace(
  /export function PrintedPagesViewer\(\{ data, customBuckets = \{\} \}.*?\n\}(?=\n\n\/\/ ─── HTML Viewer)/s,
  newComponentStr
);

fs.writeFileSync(targetPath, replaced);
console.log('Success');
