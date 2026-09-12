const fs = require('fs');
const path = require('path');

const filePaths = [
  path.join(__dirname, 'public', 'courses_data.csv'),
  path.join(__dirname, 'dist', 'courses_data.csv')
];

for (const filePath of filePaths) {
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const newLines = lines.map(line => {
      if (!line.trim()) return line;
      const parts = line.split(',');
      if (parts.length > 6) {
        const subjectCode = parts[3];
        // match english courses like eng, eng
        if (subjectCode && subjectCode.startsWith('eng') && subjectCode.includes('p')) {
          const gradeMatch = subjectCode.match(/^eng(\d+)p/);
          if (gradeMatch && gradeMatch[1]) {
            const grade = gradeMatch[1];
            parts[6] = grade; // update Grade column
          }
        }
      }
      return parts.join(',');
    });
    fs.writeFileSync(filePath, newLines.join('\n'), 'utf-8');
    console.log(`Updated ${filePath}`);
  }
}
