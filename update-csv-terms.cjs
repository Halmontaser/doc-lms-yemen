const fs = require('fs');

const filePath = 'public/courses_data.csv';
const csvContent = fs.readFileSync(filePath, 'utf-8');

// A simple CSV parser that respects quotes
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
                    // Escaped quote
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
                    i++; // skip \n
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

function stringifyCSV(lines) {
    return lines.map(line => {
        return line.map(field => {
            if (field === null || field === undefined) return '';
            const str = String(field);
            if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        }).join(',');
    }).join('\n');
}

const lines = parseCSV(csvContent);
if (lines.length < 2) {
    console.error("Empty or invalid CSV.");
    process.exit(1);
}

const headers = lines[0];
const termPartIdx = headers.indexOf('Term/Part');
const subjectCodeIdx = headers.indexOf('Subject Code');
const filenameIdx = headers.indexOf('Filename');

if (termPartIdx === -1 || subjectCodeIdx === -1) {
    console.error("Missing required columns ('Term/Part' or 'Subject Code').");
    process.exit(1);
}

// First pass: collect all base subject codes and see if they have p2
const baseSlugGroups = new Map();

for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    if (row.length < headers.length) continue; // Skip malformed/empty lines

    let subjectCode = row[subjectCodeIdx];
    if (!subjectCode) {
        // Fallback to filename if subject code is somehow missing
        subjectCode = row[filenameIdx] ? row[filenameIdx].split('_')[0] : '';
    }
    
    subjectCode = subjectCode.trim().toLowerCase();
    
    const baseMatch = subjectCode.match(/^(.*?)(p\d+)?$/i);
    const baseSlug = baseMatch ? baseMatch[1] : subjectCode;
    
    if (!baseSlugGroups.has(baseSlug)) {
        baseSlugGroups.set(baseSlug, { hasP1: false, hasP2: false });
    }
    
    if (subjectCode.endsWith('p1')) baseSlugGroups.get(baseSlug).hasP1 = true;
    if (subjectCode.endsWith('p2')) baseSlugGroups.get(baseSlug).hasP2 = true;
}

let updatedCount = 0;

// Second pass: Update Term/Part
for (let i = 1; i < lines.length; i++) {
    const row = lines[i];
    if (row.length < headers.length) continue;

    let subjectCode = row[subjectCodeIdx];
    if (!subjectCode) {
        subjectCode = row[filenameIdx] ? row[filenameIdx].split('_')[0] : '';
    }
    subjectCode = subjectCode.trim().toLowerCase();
    
    const baseMatch = subjectCode.match(/^(.*?)(p\d+)?$/i);
    const baseSlug = baseMatch ? baseMatch[1] : subjectCode;
    
    const groupInfo = baseSlugGroups.get(baseSlug) || { hasP2: false };
    
    let expectedTerm = '0';
    if (subjectCode.endsWith('p1')) {
        expectedTerm = groupInfo.hasP2 ? '1' : '0';
    } else if (subjectCode.endsWith('p2')) {
        expectedTerm = '2';
    } else if (subjectCode.endsWith('p3')) {
        expectedTerm = '3';
    }
    
    if (row[termPartIdx] !== expectedTerm) {
        row[termPartIdx] = expectedTerm;
        updatedCount++;
    }
}

const updatedCsv = stringifyCSV(lines);
fs.writeFileSync(filePath, updatedCsv, 'utf-8');

console.log(`Successfully updated 'Term/Part' for ${updatedCount} rows in courses_data.csv.`);
