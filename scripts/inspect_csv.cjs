const fs = require('fs');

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

const lines = parseCSV(fs.readFileSync('public/courses_data.csv', 'utf8'));

lines.slice(1).forEach((cols, idx) => {
    if (!cols || cols.length < 5 || !cols[0].trim()) return;
    const isMaster = cols[5]?.toLowerCase() === 'yes';
    if (!isMaster) {
        console.log(`[${cols[3]}] (${cols[0]}) - grade:${cols[6]} part:${cols[7]} -> ${cols[1]}`);
    }
});
