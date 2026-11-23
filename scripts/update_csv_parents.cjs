const fs = require('fs');
const path = require('path');

const updates = {
  'rd10p1': 'ar10p1',
  'rd10p2': 'ar10p2',
  'rd11p1': 'ar11p1',
  'rd11p2': 'ar11p2',
  'rd12p1': 'ar12p1',
};

const filePaths = [
  path.join(__dirname, '..', 'public', 'courses_data.csv'),
  path.join(__dirname, '..', 'dist', 'courses_data.csv'),
];

filePaths.forEach(fp => {
  if (!fs.existsSync(fp)) return;
  const content = fs.readFileSync(fp, 'utf8');
  const lines = content.split(/\r?\n/);
  const newLines = lines.map((line, idx) => {
    if (idx === 0 || !line.trim()) return line;
    const parts = line.split(',');
    const subjectCode = parts[3]?.trim();
    if (updates[subjectCode]) {
      parts[4] = updates[subjectCode];
      console.log(`Updated ${subjectCode} -> parent ${updates[subjectCode]} in ${path.basename(fp)}`);
      return parts.join(',');
    }
    return line;
  });
  fs.writeFileSync(fp, newLines.join('\n'), 'utf8');
});
