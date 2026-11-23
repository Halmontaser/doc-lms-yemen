const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(process.env.VITE_SUPABASE_URL, key);

function parseCSV(content) {
    const lines = [];
    let currentLine = [];
    let currentField = '';
    let inQuotes = false;
    for (let i = 0; i < content.length; i++) {
        const char = content[i];
        if (inQuotes) {
            if (char === '"') {
                if (content[i + 1] === '"') {
                    currentField += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentField += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === ',') {
                currentLine.push(currentField);
                currentField = '';
            } else if (char === '\n' || char === '\r') {
                if (char === '\r' && content[i + 1] === '\n') {
                    i++;
                }
                currentLine.push(currentField);
                lines.push(currentLine);
                currentLine = [];
                currentField = '';
            } else {
                currentField += char;
            }
        }
    }
    if (currentLine.length > 0 || currentField.length > 0) {
        currentLine.push(currentField);
        lines.push(currentLine);
    }
    return lines;
}

async function compare() {
  const { data: dbCourses } = await supabase.from('courses').select('id, slug, title, metadata');
  const csvLines = parseCSV(fs.readFileSync('public/courses_data.csv', 'utf8'));
  const headers = csvLines[0];

  const dbMap = new Map();
  dbCourses.forEach(c => {
    dbMap.set(c.slug, c);
    if (c.metadata?.subject_code) dbMap.set(c.metadata.subject_code, c);
  });

  console.log('Checking CSV rows against DB:');
  csvLines.slice(1).forEach((row, idx) => {
    if (!row || !row[0]?.trim()) return;
    const filename = row[0];
    const subjectCode = row[3];
    const parentCode = row[4];
    const isMaster = row[5];
    const title = row[1];

    const dbItem = dbMap.get(subjectCode) || dbMap.get(filename.replace('_final.json', '')) || dbMap.get(filename);
    if (dbItem) {
      const dbParent = dbItem.metadata?.parent_subject_code;
      const dbMaster = dbItem.metadata?.is_master;
      if (dbParent) {
        console.log(`CSV Row ${idx+2}: [${subjectCode}] in CSV parent="${parentCode}" vs in DB parent="${dbParent}"`);
      }
    }
  });
}

compare();
